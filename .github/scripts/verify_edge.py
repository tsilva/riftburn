"""Check an exact promotion from the public side without provider credentials."""

import hashlib
import http.client
import json
import os
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def receipt(env):
    for name in ("ASSETS", "MAPS", "GITHUB_RUN_ID", "GITHUB_RUN_ATTEMPT"):
        require(re.fullmatch(r"[1-9][0-9]*", env[name]), "Missing " + name)
    require(env["ASSETS"] != env["MAPS"], "Conflicting artifact IDs")
    for key in ("ASSETS", "MAPS", "MANIFEST", "INCREMENTAL"):
        require(env[key] and env[key] == env["EARLY_" + key], "Staging and handoff disagree on " + key)
    require(env["INCREMENTAL"] in ("true", "false"), "Missing transfer mode")
    result = json.loads(env["RECEIPT"])
    require(result["mode"] == "full" and result["manifestSha256"] == env["MANIFEST"]
            and re.fullmatch("[a-f0-9]{64}", env["MANIFEST"]), "Incorrect publication receipt")
    for key in ("assets", "publicChecks", "uploaded", "reused"):
        require(type(result[key]) is int and result[key] >= 0, "Invalid publication count")
    require(result["assets"] > 0 and result["publicChecks"] == result["assets"]
            == result["uploaded"] + result["reused"], "Incomplete publication")
    return "gha-" + env["GITHUB_RUN_ID"] + "-" + env["GITHUB_RUN_ATTEMPT"]


def get(url, headers=None):
    target = urlsplit(url)
    connection = http.client.HTTPSConnection(target.hostname, timeout=12)
    try:
        path = target.path + ("?" + target.query if target.query else "")
        connection.request("GET", path, headers={"User-Agent": "Riftburn-Release-Verification/1.0 (+https://github.com/tsilva/riftburn)", **(headers or {})})
        response = connection.getresponse()
        require(response.status == 200 and not response.getheader("cf-mitigated"),
                f"Unexpected HTTP {response.status} for " + target.path)
        body = response.read(16 * 1024 * 1024 + 1)
        require(0 < len(body) <= 16 * 1024 * 1024, "Unexpected response size")
        return response.headers, body
    finally:
        connection.close()


def warm(url, *, require_age=False):
    for delay in (0, 0.5, 1, 2):
        time.sleep(delay)
        headers, body = get(url)
        require("set-cookie" not in headers, "Cookie on public cache entry")
        if headers.get("cf-cache-status") == "HIT":
            # A newly filled edge can return a HIT before publishing its Age.
            # Wait for explicit evidence instead of assuming the age is zero.
            if require_age and "age" not in headers:
                continue
            return headers, body
    raise ValueError("No warm Cloudflare HIT for " + urlsplit(url).path)


def immutable(url, digest):
    headers, body = warm(url)
    controls = {item.strip().lower() for item in headers.get("cache-control", "").split(",")}
    require({"public", "immutable", "max-age=31536000"} <= controls
            and not controls.intersection({"private", "no-store", "no-cache"}),
            "Wrong asset cache policy")
    require(hashlib.sha256(body).hexdigest() == digest, "Wrong cached bytes")
    return body


class Bundles(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls = set()
        self.manifests = []

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == "meta" and values.get("name") == "release-manifest":
            self.manifests.append(values.get("content"))
        if tag == "script" and "src" in values:
            url = values["src"]
            # Cloudflare can append its script or a versioned beacon at the edge.
            # Only these specific script paths are outside the application manifest.
            resource = urlsplit(url)
            if (not resource.scheme and not resource.netloc
                    and resource.path == "/cdn-cgi/challenge-platform/scripts/jsd/main.js"):
                return
            if (resource.scheme == "https" and resource.netloc == "static.cloudflareinsights.com"
                    and re.fullmatch(r"/beacon[.]min[.]js/[a-zA-Z0-9_-]+", resource.path)):
                return
            self.urls.add(url)
        if tag == "link" and values.get("rel", "").lower() in ("stylesheet", "modulepreload"):
            self.urls.add(values.get("href"))


def page(site, path, ttl, release, assets, manifest):
    url = site + path
    headers, body = warm(url, require_age=True) if ttl else get(url)
    if ttl:
        require(int(headers.get("age", "-1")) in range(ttl), "Unexpected edge age")
    else:
        require(headers.get("cf-cache-status") in ("DYNAMIC", "BYPASS"), "Unexpected cached page")
    policy = {item.strip().lower() for item in headers.get("cache-control", "").split(",")}
    require("immutable" not in policy and policy.intersection({"no-cache", "max-age=0", "no-store"}),
            "Browser must revalidate mutable content")
    text = body.decode("utf-8")
    require(set(re.findall(r"(?<![\w-])gha-\d+-\d+(?![\w-])", text)) == {release},
            "Stale, missing or mixed release on " + path)
    if ttl:
        for suffix, extra in (("?cache_probe=1", {}), ("", {"Cookie": "cache_probe=1"})):
            excluded, _ = get(url + suffix, extra)
            require(excluded.get("cf-cache-status") in ("DYNAMIC", "BYPASS"), "Unsafe cache variant")
    if path in ("/robots.txt", "/sitemap.xml"):
        return set()
    require(headers.get("content-type", "").startswith("text/html"), "Expected HTML")
    parser = Bundles()
    parser.feed(text)
    require(parser.manifests == [manifest], "Wrong or ambiguous release manifest")
    require(parser.urls and None not in parser.urls, "Missing application bundles")
    for ref in parser.urls:
        if ref not in assets:
            parsed = urlsplit(ref)
            host = (parsed.hostname or "local")[:80]
            raise ValueError(f"Unrecognized application bundle at {host} ({parsed.path[:100]!r})")
    return parser.urls


def live(config, release, digest):
    require(re.fullmatch(r"gha-[1-9]\d*-[1-9]\d*", release)
            and re.fullmatch("[0-9a-f]{64}", digest), "Invalid promotion identity")
    policy = config["r2"]
    site = "https://" + config["productionDomains"][0]
    cdn = "https://" + policy["assetDomain"]
    manifest = f"{cdn}/site-assets/{digest}/publication.json?v={digest}"
    objects = json.loads(immutable(manifest, digest))["objects"]
    require(0 < len(objects) <= 1024, "Invalid inventory")
    assets = {}
    for item in objects:
        url, sha = item["url"], item["sha256"]
        require(re.fullmatch("[0-9a-f]{64}", sha) and url not in assets and
                re.fullmatch(re.escape(cdn) + r"/site-assets/[\w./-]+\?(v=" + sha +
                             "|dpl=" + release + ")", url) and "/../" not in url,
                "Invalid versioned asset")
        assets[url] = sha
    routes = {"/": 0, **policy["cachedRoutes"]}
    with ThreadPoolExecutor(max_workers=4) as pool:
        checks = [pool.submit(page, site, path, ttl, release, assets, manifest) for path, ttl in routes.items()]
        used = set().union(*(check.result() for check in checks))
        # Small sites prove every HIT. Large sites verify all entry bundles here
        # and already verified every asset through the publisher before promotion.
        selected = assets.keys() if len(assets) <= 32 else used
        for result in pool.map(lambda url: bool(immutable(url, assets[url])), selected):
            require(result, "Missing asset")
    print(f"Verified {release}, {len(routes)} routes and {len(selected)} warm assets plus manifest")


if __name__ == "__main__":
    env = os.environ
    if sys.argv[1:] == ["receipt"]:
        with open(env["GITHUB_OUTPUT"], "a") as out:
            print("release=" + receipt(env), file=out)
    elif sys.argv[1:] == ["live"]:
        live(json.loads(Path(__file__).with_name("production-delivery.json").read_text()),
             env["RELEASE"], env["MANIFEST"])
    else:
        sys.exit("Use receipt or live")
