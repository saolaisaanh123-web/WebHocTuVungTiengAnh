#!/usr/bin/env python3
"""Recheck all IPA rows against original hash-matched local publisher bodies.

Requires the retained source registry; does not fetch the web or invent a new
source access date. The portable unit suite separately validates review hashes,
identity, source metadata, immutability and the literal span/IPA correspondence.
"""
import argparse
import hashlib
import json
from pathlib import Path
import runpy

ROOT = Path(__file__).resolve().parents[1]
def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--source-registry", required=True, type=Path)
    args = ap.parse_args()
    module = runpy.run_path(str(ROOT / "scripts/build-verified-us-pronunciation.py"))
    registry = json.loads(args.source_registry.read_text())
    words = module["corpus"]()
    manifest = json.loads((ROOT / "data/pronunciation/verified-us.json").read_text())
    indexed = {}
    for record in registry.values():
        indexed.setdefault(record["wordId"], []).append(record)
    checked = 0
    for row in manifest["entries"]:
        candidates = [module["extract"](words[row["wordId"]], record)[0] for record in indexed.get(row["wordId"], [])]
        assert row in candidates, f'{row["wordId"]}: missing exact SHA/body/header/POS/sense/primary NAmE match'
        checked += 1
    actual = hashlib.sha256(module["canonical"](manifest["entries"]).encode()).hexdigest()
    assert actual == manifest["review"]["contentSha256"], "review content hash changed"
    print(f'{checked} IPA rows reread from their original SHA-verified cached American HTML; original access dates retained. Review status: {manifest["review"]["status"]}.')
if __name__ == "__main__":
    main()
