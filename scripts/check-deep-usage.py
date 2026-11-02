#!/usr/bin/env python3
"""Validate the o–q usage supplements and their frozen field-review evidence.

The default check reads packaged metadata only. It does not claim to fetch a
publisher or to assess English automatically. --cache-proof-dir additionally
rereads the local source bodies used in the recorded editorial review, checks
their byte hashes, and locates the exact anchors without publishing those bodies.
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
INDEX = ROOT / "data/authoring/deep-usage-evidence-2026-10-31.json"
FIELDS = ("patterns", "note", "example", "mistake", "countability", "principalParts")
HOSTS = {"www.oxfordlearnersdictionaries.com", "www.merriam-webster.com"}


def digest(value):
    return hashlib.sha256(json.dumps(
        value, ensure_ascii=False, sort_keys=True, separators=(",", ":")
    ).encode()).hexdigest()


def content_digest(entry):
    return digest({key: value for key, value in entry.items() if key != "review"})


def load_entries():
    return [entry for group in "opq" for entry in json.loads(
        (ROOT / f"data/usage/group-{group}.json").read_text()
    )]


def validate_entry(entry, proof, word):
    ident = entry["wordId"]
    assert (entry["headword"], entry["partOfSpeech"], entry["meaningVi"]) == (
        word["word"], word["part_of_speech"], word["meaning_vi"]
    ), ("stale sense/POS binding", ident)
    review = entry["review"]
    assert review["status"] == "reviewed", ("unreviewed entry", ident)
    assert review["authorId"].strip() and review["reviewerId"].strip()
    assert review["authorId"] != review["reviewerId"], ("self review", ident)
    datetime.fromisoformat(review["reviewedAt"].replace("Z", "+00:00"))
    assert content_digest(entry) == review["contentSha256"] == proof["contentSha256"], (
        "content changed after review", ident
    )
    assert proof["authorId"] == review["authorId"]
    assert proof["reviewerId"] == review["reviewerId"]
    assert proof["reviewedAt"] == review["reviewedAt"]
    assert proof["verification"] == "cached-body-sha256"
    assert set(proof["fields"]) == {key for key in FIELDS if key in entry}
    sources = {source["id"]: source for source in entry["sources"]}
    assert sources and set(sources) == set(proof["sources"])
    for source_id, source in sources.items():
        saved = proof["sources"][source_id]
        url = urlsplit(source["url"])
        assert url.scheme == "https" and url.hostname in HOSTS
        assert not url.username and not url.password and not url.query
        assert source["status"] == 200 and source["scope"].startswith("usage")
        assert source["identity"] == {
            "headword": word["word"], "partOfSpeech": word["part_of_speech"]
        }
        assert re.fullmatch("[a-f0-9]{64}", source["sha256"])
        datetime.fromisoformat(source["checkedAt"].replace("Z", "+00:00"))
        # An article about another headword keeps its real title and identity.
        # A named teaching panel supports the target construction; it is never
        # relabeled as the target's primary dictionary article.
        assert saved["receipt"] == source, ("receipt changed", ident)
        assert saved["articleHeadword"].strip() and saved["articleTitle"] == source["title"]
        assert saved["relation"] in ("primary-article", "explicit-named-construction", "same-lexeme-inflection")
        if saved["relation"] == "primary-article":
            assert saved["articleHeadword"].casefold() == word["word"].casefold()
        elif saved["relation"] == "same-lexeme-inflection":
            assert (saved["articleHeadword"], word["word"]) == ("vibe", "vibes")
            assert saved["targetExplicitlyNamed"] is True
        else:
            assert saved["targetExplicitlyNamed"] is True
            assert "countability" not in entry and "principalParts" not in entry, (
                "cross-headword receipt cannot prove countability or forms", ident
            )
    for field, field_proof in proof["fields"].items():
        check = review["fields"][field]
        assert check["status"] == "reviewed" and check["scope"] == "usage"
        assert check["sourceIds"] and check["sourceIds"] == field_proof["sourceIds"]
        assert set(check["sourceIds"]) <= set(sources)
        anchors = field_proof["anchorSha256"]
        assert anchors and all(re.fullmatch("[a-f0-9]{64}", h) for h in anchors)
    assert entry["example"]["origin"] == "authored"
    assert entry["example"]["translationOrigin"] == "authored"
    assert entry["example"]["en"] != word["example_en"]
    assert entry["example"]["en"].strip() and entry["example"]["vi"].strip()


class ReadableText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.skip = 0
        self.parts = []

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self.skip += 1

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self.skip -= 1

    def handle_data(self, value):
        if not self.skip and value.strip():
            self.parts.append(value.strip())


def normalized(text):
    return " ".join(text.split())


def check_cached_sources(directory, index):
    noun = json.loads((directory / "countability/field-evidence.json").read_text())
    verb = [json.loads(path.read_text()) for path in sorted(
        (directory / "verb-patterns/proofs").glob("*.json")
    )]
    local = {row["wordId"]: row for row in noun + verb}
    for ident, proof in index.items():
        source = local[ident]
        body = Path(source["cachedBodyPath"]).read_bytes()
        receipt = next(iter(proof["sources"].values()))["receipt"]
        assert hashlib.sha256(body).hexdigest() == receipt["sha256"], (
            "cached body hash mismatch", ident
        )
        parser = ReadableText()
        parser.feed(body.decode("utf-8", errors="replace"))
        # Inline dictionary markup often has no separating space in text_content
        # while HTMLParser emits separate text nodes. Ignore whitespace only;
        # retain every letter, punctuation mark and source anchor hash.
        text = re.sub(r"\s+", "", "".join(parser.parts))
        raw_fields = source["fieldEvidence"]
        for field, frozen in proof["fields"].items():
            anchors = raw_fields[field]
            if isinstance(anchors, dict):
                anchors = anchors["anchors"]
            assert [hashlib.sha256(a.encode()).hexdigest() for a in anchors] == frozen["anchorSha256"]
            assert all(re.sub(r"\s+", "", a) in text for a in anchors), (
                "recorded evidence anchor absent from cached article", ident, field
            )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache-proof-dir", type=Path)
    args = parser.parse_args()
    data = json.loads(INDEX.read_text())
    entries = load_entries()
    index = data["entries"]
    words = {word["id"]: word for word in read_records(ROOT / "public/data/vocabulary.txt")}
    assert len(entries) == len({row["wordId"] for row in entries}) == len(index)
    assert set(index) == {row["wordId"] for row in entries}
    legacy = [entry for group in "abcdefghijklmn" for entry in json.loads(
        (ROOT / f"data/usage/group-{group}.json").read_text()
    )]
    assert {e["wordId"] for e in entries}.isdisjoint({e["wordId"] for e in legacy})
    for entry in entries:
        validate_entry(entry, index[entry["wordId"]], words[entry["wordId"]])
    if args.cache_proof_dir:
        check_cached_sources(args.cache_proof_dir, index)
    print(f"PASS: {len(entries)} field-reviewed deep supplements; "
          f"{sum('countability' in e for e in entries)} countability notes, "
          f"{sum('principalParts' in e for e in entries)} form tables. "
          + ("Cached bodies and anchors reread; no fresh network request."
             if args.cache_proof_dir else "Packaged metadata/hash check; no publisher fetch."))


if __name__ == "__main__":
    main()
