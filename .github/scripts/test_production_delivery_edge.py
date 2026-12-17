"""Credential-free cache and publisher regression checks."""

import hashlib
import importlib.util
import json
import unittest
from pathlib import Path
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("edge", Path(__file__).with_name("verify_edge.py"))
edge = importlib.util.module_from_spec(spec)
spec.loader.exec_module(edge)


class EdgeTests(unittest.TestCase):
    def setUp(self):
        self.config = {"productionDomains": ["example.test"], "r2": {
            "assetDomain": "assets.example.test", "cachedRoutes": {"/": 600}}}
        self.js = b"example()"
        self.sha = hashlib.sha256(self.js).hexdigest()
        self.url = f"https://assets.example.test/site-assets/{self.sha}/app.js?v={self.sha}"
        self.manifest = json.dumps({"objects": [{"url": self.url, "sha256": self.sha}]}).encode()
        self.digest = hashlib.sha256(self.manifest).hexdigest()
        manifest = f"https://assets.example.test/site-assets/{self.digest}/publication.json?v={self.digest}"
        self.html = (f'<html data-dpl-id="gha-15-1"><meta name="release-manifest" content="{manifest}">'
                     f'<script src="{self.url}"></script></html>').encode()
        self.headers = {"cf-cache-status": "HIT", "content-type": "text/html",
                        "cache-control": "max-age=0, must-revalidate", "age": "1"}
        self.bypass = "DYNAMIC"
        self.static = {"cf-cache-status": "HIT", "cache-control": "public, max-age=31536000, immutable"}

    def fetch(self, url, headers=None):
        if url == self.url:
            return self.static, self.js
        if url == f"https://assets.example.test/site-assets/{self.digest}/publication.json?v={self.digest}":
            return self.static, self.manifest
        if url == "https://example.test/" and not headers:
            return self.headers, self.html
        self.assertTrue(headers or "?cache_probe=1" in url)
        return {"cf-cache-status": self.bypass}, self.html

    def check(self):
        with patch.object(edge, "get", self.fetch), patch.object(edge.time, "sleep"):
            edge.live(self.config, "gha-15-1", self.digest)

    def test_warm_and_uncached(self):
        self.check()
        self.config["r2"]["cachedRoutes"] = {}
        self.headers["cf-cache-status"] = "DYNAMIC"
        self.check()

    def test_stale_mixed_missing_and_wrong_bytes(self):
        good = self.html
        for html in (good.replace(self.digest.encode(), b"b" * 64), good + good,
                     good.replace(b"release-manifest", b"unrecognized"), good.replace(b"gha-15", b"gha-14"), good.replace(b"app.js", b"other.js"),
                     good + b"gha-12-1", b"challenge"):
            self.html = html
            with self.assertRaises(ValueError):
                self.check()
        self.html = good
        self.js = b"obsolete"
        with self.assertRaises(ValueError):
            self.check()

    def test_known_cloudflare_injections_only(self):
        original = self.html
        for src in ("/cdn-cgi/challenge-platform/scripts/jsd/main.js?ray=fixture",
                    "https://static.cloudflareinsights.com/beacon.min.js/v123"):
            self.html = original + f'<script src="{src}"></script>'.encode()
            self.check()
        for src in ("/cdn-cgi/unrecognized.js", "https://example.test/beacon.min.js/v123",
                    "https://static.cloudflareinsights.com/other.js",
                    "https://cdn.example.test/cdn-cgi/challenge-platform/scripts/jsd/main.js"):
            self.html = original + f'<script src="{src}"></script>'.encode()
            with self.assertRaises(ValueError):
                self.check()

    def test_page_waits_for_explicit_age_on_a_new_edge(self):
        first = self.headers.copy()
        del first["age"]
        with patch.object(edge, "get", side_effect=[(first, self.html), (self.headers, self.html)]) as get, \
                patch.object(edge.time, "sleep"):
            self.assertEqual(edge.warm("https://example.test/", require_age=True), (self.headers, self.html))
            self.assertEqual(get.call_count, 2)
        self.headers = first
        with self.assertRaisesRegex(ValueError, "No warm Cloudflare HIT"):
            self.check()

    def test_cache_policy(self):
        for changed in ({"age": "600"}, {"age": "601"}, {"cf-cache-status": "MISS"}, {"set-cookie": "x"},
                        {"cache-control": "public,max-age=31536000,immutable"}):
            with patch.dict(self.headers, changed), self.assertRaises(ValueError):
                self.check()
        self.bypass = "HIT"
        with self.assertRaises(ValueError):
            self.check()

    def test_promotion_receipt(self):
        result = dict(mode="full", manifestSha256=self.digest, assets=2, uploaded=1, reused=1, publicChecks=2)
        env = dict(ASSETS="888", MAPS="777", GITHUB_RUN_ID="15", GITHUB_RUN_ATTEMPT="1",
                   MANIFEST=self.digest, RECEIPT=json.dumps(result), INCREMENTAL="false",
                   EARLY_MANIFEST=self.digest, EARLY_MAPS="777", EARLY_ASSETS="888", EARLY_INCREMENTAL="false")
        for key in ("EARLY_MANIFEST", "EARLY_MAPS", "EARLY_ASSETS", "EARLY_INCREMENTAL"):
            with self.assertRaises(ValueError):
                edge.receipt(env | {key: "mismatch"})
        self.assertEqual(edge.receipt(env), "gha-15-1")
        for changed in ({"assets": 3}, {"uploaded": -1}, {"publicChecks": 0}, {"mode": "storage"},
                        {"manifestSha256": "b" * 64}, {"reused": True}):
            with self.assertRaises(ValueError):
                edge.receipt(env | {"RECEIPT": json.dumps(result | changed)})
