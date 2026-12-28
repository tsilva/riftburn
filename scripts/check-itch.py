"""Check the itch.io entry point and, optionally, the downloaded Actions ZIP."""

import argparse
import hashlib
from html.parser import HTMLParser
from pathlib import Path
from zipfile import ZipFile

ENTRY = Path(__file__).resolve().parents[1] / "itch" / "index.html"
ORIGIN = "https://riftburn.tsilva.eu"


class Embed(HTMLParser):
    def __init__(self):
        super().__init__()
        self.frames = []
        self.policies = []

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag not in {"html", "head", "meta", "title", "style", "body", "iframe"}:
            raise ValueError(f"Unexpected element in static wrapper: {tag}")
        if tag == "meta" and "http-equiv" in values:
            if values["http-equiv"].lower() != "content-security-policy" or self.frames:
                raise ValueError("Only a content policy before the frame is supported")
            self.policies.append(values["content"])
        if tag == "iframe":
            self.frames.append(values)


def check(source):
    page = Embed()
    page.feed(source.decode("utf-8"))
    page.close()
    if len(page.frames) != 1:
        raise ValueError("Expected one game frame")
    frame = page.frames[0]
    if frame.get("src") != ORIGIN + "/#platform=itch" or "srcdoc" in frame or not frame.get("title"):
        raise ValueError("Expected a named frame loading the production homepage with the itch marker")
    if frame.get("referrerpolicy") != "no-referrer" or "allowfullscreen" not in frame:
        raise ValueError("Missing referrer protection or fullscreen support")
    permissions = {item.strip() for item in frame.get("allow", "").split(";")}
    if permissions != {f"{feature} {ORIGIN}" for feature in ("fullscreen", "autoplay", "clipboard-write")}:
        raise ValueError("Unexpected frame permissions")
    if page.policies != [f"default-src 'none'; frame-src {ORIGIN}; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"]:
        raise ValueError("Unexpected wrapper content policy")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", nargs="?", type=Path)
    args = parser.parse_args()
    source = ENTRY.read_bytes()
    check(source)
    if args.archive:
        with ZipFile(args.archive) as archive:
            if archive.namelist() != ["index.html"] or archive.read("index.html") != source:
                raise ValueError("Expected only the checked index.html at the ZIP root")
    print("Verified itch.io entry point", hashlib.sha256(source).hexdigest())
