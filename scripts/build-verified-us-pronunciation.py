#!/usr/bin/env python3
"""Extract literal American IPA from retained, SHA-verified publisher HTML.

Offline editorial tool, not a scraper or pronunciation generator. Requires the
existing per-sense source registry/cache and produces DRAFT data for separate
review. No audio, full definitions, inferred IPA, TXT or learner data is copied.
"""
import argparse
import hashlib
import json
import re
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VOID = set("area base br col embed hr img input link meta param source track wbr".split())
# These retained OAAD pages flatten reduced/connected-speech variants together
# without labels or usage conditions. A literal transcription is insufficient
# to teach when they apply; keep the entire row pending rather than guessing a
# strong-form selector or presenting /t/, /d/, etc. as isolated-word equivalents.
UNLABELLED_CONTEXT_VARIANTS = set("""
anyone anyone could for when of until her must themselves your shall ourselves
him everyone yours and to into or what us whatever onto our some ours at wherever
you would them but whenever should their
""".split())


class Node:
    def __init__(self, tag, attrs=(), parent=None):
        self.tag, self.attrs, self.parent, self.children = tag, dict(attrs), parent, []
    def has(self, name):
        return name in self.attrs.get("class", "").split()
    def walk(self):
        yield self
        for child in self.children:
            if isinstance(child, Node):
                yield from child.walk()
    def text(self, exclude=()):
        if any(self.has(name) for name in exclude):
            return ""
        return "".join(c.text(exclude) if isinstance(c, Node) else c for c in self.children)

class Page(HTMLParser):
    def __init__(self, html):
        super().__init__(convert_charrefs=True)
        self.root = self.at = Node("document")
        self.feed(html)
    def handle_starttag(self, tag, attrs):
        node = Node(tag, attrs, self.at)
        self.at.children.append(node)
        if tag not in VOID:
            self.at = node
    def handle_startendtag(self, tag, attrs):
        self.at.children.append(Node(tag, attrs, self.at))
    def handle_endtag(self, tag):
        current = self.at
        while current.parent and current.tag != tag:
            current = current.parent
        if current.tag == tag and current.parent:
            self.at = current.parent
    def handle_data(self, text):
        self.at.children.append(text)

def corpus():
    words = {}
    for block in (ROOT / "public/data/vocabulary.txt").read_text().strip().split("\n---\n"):
        fields = {}
        for line in block.splitlines():
            key, _, value = line.partition(":")
            fields[key] = value.lstrip(" ")
        words[fields["id"]] = fields
    return words

def canonical(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))

def extract(word, record):
    receipt = record["receipt"]
    if "/definition/american_english/" not in receipt["url"] or receipt.get("status") != 200:
        return None, "not an American source"
    body = None
    for name in record.get("cachedBodyPaths", []):
        path = Path(name)
        if path.is_file() and hashlib.sha256(path.read_bytes()).hexdigest() == receipt["sha256"]:
            body = path.read_text()
            break
    if body is None:
        return None, "missing hash-matched body"
    page = Page(body).root
    top = next((n for n in page.walk() if n.has("top-container")), None)
    if not top:
        return None, "missing primary article header"
    head = next((n for n in top.walk() if n.tag in ("h1", "h2") and (n.has("h") or n.has("headword"))), None)
    pos = next((n for n in top.walk() if n.has("pos")), None)
    if not head or not pos:
        return None, "missing headword or POS"
    headword, part = head.text().strip(), pos.text().strip()
    if headword not in [word["word"], word.get("preferred_us_spelling", "")] or part != word.get("part_of_speech", ""):
        return None, "primary headword/POS mismatch"
    # A pronunciation from an inflected form, idiom, embedded example or related
    # entry is never used as the primary pronunciation of the requested sense.
    group = next((n for n in top.walk() if n.has("pron-gs") and n.attrs.get("source") == "OAAD"), None)
    if not group:
        return None, "missing primary OAAD pronunciation group"
    phonemes = []
    for node in group.walk():
        if not node.has("phon"):
            continue
        labels = [n.text().strip() for n in node.walk() if n.has("name")]
        if labels != ["NAmE"]:
            continue
        text = node.text(("name", "separator", "wrap")).strip()
        if not text or not re.fullmatch(r"[^\r\n/]{1,120}", text):
            return None, "unexpected IPA span needs manual parsing"
        phonemes.append({"elementId": node.attrs.get("eid", node.attrs.get("id", "")), "literal": text, "ipa": f"/{text}/"})
    if not phonemes:
        return None, "missing literal NAmE span"
    if len(phonemes) > 1 and headword in UNLABELLED_CONTEXT_VARIANTS:
        return None, "unlabelled connected/reduced variants need separate usage review"

    sense_id = record.get("sourceIdentity") or receipt.get("sense_ref", "")
    if not sense_id or not any(n.attrs.get("id") == sense_id for n in page.walk()):
        return None, "selected sense anchor absent"
    title = next((n.text().strip() for n in page.walk() if n.tag == "title"), "")
    return {
        "wordId": word["id"], "headword": word["word"],
        "partOfSpeech": word.get("part_of_speech", ""), "meaningVi": word["meaning_vi"],
        "pronunciations": list(dict.fromkeys(p["ipa"] for p in phonemes)),
        "source": {"url": receipt["url"], "title": title, "checkedAt": receipt["checkedAt"],
                   "sha256": receipt["sha256"], "status": 200, "articleHeadword": headword,
                   "articlePartOfSpeech": part, "senseId": sense_id, "phonemes": phonemes},
    }, None

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--source-registry", required=True, type=Path)
    ap.add_argument("--write", action="store_true")
    ap.add_argument("--output", type=Path, default=ROOT / "data/pronunciation/verified-us.json")
    args = ap.parse_args()
    registry, words = json.loads(args.source_registry.read_text()), corpus()
    entries, skipped = {}, {}
    for record in registry.values():
        word = words.get(record["wordId"])
        if not word or word.get("ipa", "").strip() or record["wordId"] in entries:
            continue
        row, reason = extract(word, record)
        if row:
            entries[word["id"]] = row
        elif "/definition/american_english/" in record["receipt"]["url"]:
            skipped[word["id"]] = reason
    rows = [entries[key] for key in sorted(entries)]
    data = {"schemaVersion": 1, "review": {"status": "draft", "authorId": "finish_startup", "contentSha256": hashlib.sha256(canonical(rows).encode()).hexdigest()}, "entries": rows}
    print(json.dumps({"verifiedLiteralRows": len(rows), "skipped": skipped, "review": data["review"], "wrote": args.write}, ensure_ascii=False, indent=2))
    if args.write:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")

if __name__ == "__main__":
    main()
