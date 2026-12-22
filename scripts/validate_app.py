#!/usr/bin/env python3
"""Static quality gate for the single-page checklist app."""
from html.parser import HTMLParser
from pathlib import Path
import json
import subprocess
import tempfile
import sys

ROOT = Path(__file__).resolve().parents[1]
HTML = ROOT / "index.html"

class AppParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.scripts = []
        self.ids = set()
        self.doctypes = 0
        self.current_script = None
        self.current_type = ""
        self.errors = []

    def handle_decl(self, decl):
        if decl.lower().startswith("doctype"):
            self.doctypes += 1

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "id" in attrs:
            self.ids.add(attrs["id"])
        if tag.lower() == "script":
            if self.current_script is not None:
                self.errors.append("Nested/unclosed script tag")
            self.current_script = []
            self.current_type = (attrs.get("type") or "").lower()

    def handle_data(self, data):
        if self.current_script is not None:
            self.current_script.append(data)

    def handle_endtag(self, tag):
        if tag.lower() == "script" and self.current_script is not None:
            self.scripts.append((self.current_type, "".join(self.current_script)))
            self.current_script = None
            self.current_type = ""

def fail(message):
    print("FAIL:", message)
    sys.exit(1)

if not HTML.exists():
    fail("index.html is missing")

parser = AppParser()
parser.feed(HTML.read_text(encoding="utf-8"))
parser.close()

if parser.current_script is not None:
    fail("An inline script is not closed")
if parser.doctypes != 1:
    fail(f"Expected one document doctype, found {parser.doctypes}")
if parser.errors:
    fail("; ".join(parser.errors))

required_ids = {"iframeHost", "embeddedFrame", "tmhCabinet", "tmhCabinetContent", "tmhDeveloperCabinetBtn"}
missing = sorted(required_ids - parser.ids)
if missing:
    fail("Required UI elements missing: " + ", ".join(missing))

checked = 0
with tempfile.TemporaryDirectory() as tmp:
    for index, (script_type, script) in enumerate(parser.scripts):
        if script_type in {"application/json", "application/ld+json", "importmap"} or not script.strip():
            continue
        path = Path(tmp) / f"inline-{index}.js"
        path.write_text(script, encoding="utf-8")
        result = subprocess.run(["node", "--check", str(path)], capture_output=True, text=True)
        if result.returncode:
            fail(f"JavaScript syntax error in inline script #{index}:\n{result.stderr}")
        checked += 1

for name in ("manifest.json", "oborudovanie.json"):
    path = ROOT / name
    if path.exists():
        try:
            json.loads(path.read_text(encoding="utf-8"))
        except Exception as exc:
            fail(f"{name} is invalid JSON: {exc}")

sw = ROOT / "sw.js"
if sw.exists():
    result = subprocess.run(["node", "--check", str(sw)], capture_output=True, text=True)
    if result.returncode:
        fail("sw.js JavaScript syntax error:\n" + result.stderr)

print(f"OK: HTML structure, {checked} inline JavaScript blocks, service worker and JSON files validated.")
