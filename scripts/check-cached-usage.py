#!/usr/bin/env python3
"""Check r–u source-scoped usage notes and independently reviewed evidence.

Default checks are portable metadata/integrity audits, not new publisher visits
or an automated judgment of English. With --cache-proof-dir, reread the retained
publisher HTML and verify every body/anchor against the frozen evidence hashes.
"""
import argparse
import hashlib
import json
import re
from datetime import datetime
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

from corpus_io import read_records

ROOT = Path(__file__).resolve().parents[1]
INDEX = ROOT / "data/authoring/cached-usage-evidence-2026-11-12.json"
GROUPS = "rstu"
FIELDS = ("patterns", "note", "example")
HOSTS = {"www.oxfordlearnersdictionaries.com", "www.merriam-webster.com"}
PROOFS = {"r": "other/proofs.json", "s": "functions/proofs.json",
          "t": "functions/remaining-proofs.json", "u": "other/phrasal-reviewed-proofs.json"}


def digest(value):
    return hashlib.sha256(json.dumps(value, ensure_ascii=False, sort_keys=True,
                                     separators=(",", ":")).encode()).hexdigest()


def content_digest(entry):
    return digest({key: value for key, value in entry.items() if key != "review"})


def load_entries():
    return [row for group in GROUPS for row in json.loads(
        (ROOT / f"data/usage/group-{group}.json").read_text())]


def validate_entry(entry, proof, word, context, review):
    ident = entry["wordId"]
    assert (entry["headword"], entry["partOfSpeech"], entry["meaningVi"]) == (
        word["word"], word["part_of_speech"], word["meaning_vi"]), ("stale identity", ident)
    recorded = entry["review"]
    assert recorded["status"] == "reviewed" and review["verdict"] == "approved"
    assert recorded["authorId"].strip() and recorded["reviewerId"].strip()
    assert recorded["authorId"] != recorded["reviewerId"], ("self review", ident)
    assert proof["authorId"] == recorded["authorId"]
    assert proof["reviewerId"] == review["reviewerId"] == recorded["reviewerId"]
    assert proof["reviewedAt"] == review["reviewedAt"] == recorded["reviewedAt"]
    datetime.fromisoformat(recorded["reviewedAt"].replace("Z", "+00:00"))
    assert content_digest(entry) == recorded["contentSha256"] == proof["contentSha256"] == review["contentSha256"], ("changed after review", ident)
    assert proof["verification"] == "cached-body-sha256-and-independent-editorial-review"
    assert set(proof["fields"]) == set(FIELDS) == set(recorded["fields"])
    # This batch adds explicit constructions/notes, not unproven new morphology,
    # noun countability, or invented common-error pairs.
    assert not any(field in entry for field in ("principalParts", "countability", "mistake"))
    assert entry["patterns"] and all(p["form"].strip() and p["explanation"].strip() for p in entry["patterns"])
    assert entry["note"].strip()
    assert len(entry["sources"]) == 1
    source = entry["sources"][0]
    assert source == proof["source"]["receipt"], ("changed receipt", ident)
    assert review.get("sourceBodySha256", review.get("bodySha256")) == source["sha256"], ("review body mismatch", ident)
    assert review["sourceIdentity"] == proof["source"]["selectedIdentity"]
    assert review.get("checks") and all(value is True for value in review["checks"].values())
    if "sourceUrl" in review:
        assert review["sourceUrl"] == source["url"]
    if "retainedContextSha256" in review:
        assert review["retainedContextSha256"] == context["contentSha256"]
    parsed = urlsplit(source["url"])
    assert parsed.scheme == "https" and parsed.hostname in HOSTS and not parsed.username and not parsed.password and not parsed.query
    assert source["status"] == 200 and source["scope"].startswith("usage")
    assert source["title"] == proof["source"]["actualArticleTitle"]
    assert source["identity"]["headword"] == word["word"] and source["identity"]["partOfSpeech"] == word["part_of_speech"]
    assert proof["source"]["selectedIdentity"].strip()
    if "senseId" in source["identity"]:
        assert source["identity"]["senseId"] == proof["source"]["selectedIdentity"]
    assert re.fullmatch("[a-f0-9]{64}", source["sha256"])
    datetime.fromisoformat(source["checkedAt"].replace("Z", "+00:00"))
    for field, evidence in proof["fields"].items():
        own = recorded["fields"][field]
        assert own["status"] == "reviewed" and own["scope"] == "usage"
        assert own["sourceIds"] == evidence["sourceIds"] == [source["id"]]
        assert evidence["anchorSha256"] and all(re.fullmatch("[a-f0-9]{64}", sha) for sha in evidence["anchorSha256"])
    example = entry["example"]
    assert example["origin"] == example["translationOrigin"] == "authored"
    assert (example["en"], example["vi"]) == (context["en"], context["vi"]), ("reused context changed", ident)
    assert example.get("alternatives", []) == context.get("alternatives", [])
    assert context["authorId"] != context["reviewerId"]
    assert {key: context[key] for key in ("sourceId", "authorId", "reviewerId", "reviewedAt", "contentSha256")} == proof["retainedContext"]
    assert example["en"] != word["example_en"]


class Text(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.skip, self.parts = 0, []
    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self.skip += 1
    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self.skip -= 1
    def handle_data(self, text):
        if not self.skip:
            self.parts.append(text)


def field_anchors(raw, field):
    own = raw["fieldEvidence"][field]
    return own.get("anchors") or [raw["anchors"][i] for i in own["anchorIndexes"]]


def check_cached_sources(directory, index):
    raw = {row["wordId"]: row for name in PROOFS.values()
           for row in json.loads((directory / name).read_text())}
    parsed = {}
    for ident, proof in index.items():
        row = raw[ident]
        path = Path(row["cachedBodyPath"])
        source = proof["source"]["receipt"]
        if path not in parsed:
            body = path.read_bytes()
            parser = Text()
            parser.feed(body.decode("utf-8", errors="replace"))
            parsed[path] = (hashlib.sha256(body).hexdigest(), re.sub(r"\s+", "", "".join(parser.parts)))
        sha, text = parsed[path]
        assert sha == source["sha256"], ("cached body mismatch", ident)
        for field, evidence in proof["fields"].items():
            anchors = field_anchors(row, field)
            assert [hashlib.sha256(a.encode()).hexdigest() for a in anchors] == evidence["anchorSha256"]
            assert all(re.sub(r"\s+", "", a) in text for a in anchors), ("missing source anchor", ident, field)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache-proof-dir", type=Path)
    args = parser.parse_args()
    document = json.loads(INDEX.read_text())
    entries = load_entries()
    index = document["entries"]
    words = {w["id"]: w for w in read_records(ROOT / "public/data/vocabulary.txt")}
    contexts = {row["wordId"]: row for path in (ROOT / "data/usage-contexts").glob("range-*.json") for row in json.loads(path.read_text())}
    reviews = {row["wordId"]: row for path in document["reviewArtifacts"] for row in json.loads((ROOT / path).read_text())["entries"]}
    assert len(entries) == len({row["wordId"] for row in entries}) == len(index) == len(reviews) == 256
    assert set(index) == set(reviews) == {row["wordId"] for row in entries}
    old_ids = {row["wordId"] for group in "abcdefghijklmnopq" for row in json.loads((ROOT / f"data/usage/group-{group}.json").read_text())}
    assert set(index).isdisjoint(old_ids), "An older deep supplement was replaced"
    for row in entries:
        ident = row["wordId"]
        validate_entry(row, index[ident], words[ident], contexts[ident], reviews[ident])
    actual = {"entries": len(entries), "patterns": sum(len(e["patterns"]) for e in entries),
              "distinctSourceURLs": len({s["url"] for e in entries for s in e["sources"]}),
              "retainedContexts": len(entries)}
    assert document["counts"] == actual
    if args.cache_proof_dir:
        check_cached_sources(args.cache_proof_dir, index)
    print(f"PASS: {len(entries)} reviewed, sense-bound cached-source usage notes; "
          f"{actual['patterns']} patterns, {actual['distinctSourceURLs']} URLs; all bilingual contexts retained. "
          + ("Cached HTML/hash/anchors reread; no new publisher request." if args.cache_proof_dir else "Portable metadata/hash audit; no publisher fetch."))

if __name__ == "__main__":
    main()
