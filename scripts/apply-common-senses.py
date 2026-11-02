#!/usr/bin/env python3
"""Validate and append explicitly authored common senses without editing old rows.

Default: read-only draft preview. Publication requires a separate reviewer and
an approval hash for every entry. No runtime file is written by this script.
"""
import argparse
from copy import deepcopy
from datetime import datetime
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import runpy
from urllib.parse import urlsplit
from corpus_io import read_records, serialize_records

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_MANIFEST = ROOT / 'data/authoring/common-senses-2026-10-31.json'
AUTHOR_CONTENT_KEYS = ('word', 'source', 'secondContext')


def digest(value):
    return hashlib.sha256(value).hexdigest()


def entry_digest(entry):
    return digest(json.dumps({key: entry[key] for key in AUTHOR_CONTENT_KEYS},
                            ensure_ascii=False, sort_keys=True,
                            separators=(',', ':')).encode())


def load_common_senses(path=DEFAULT_MANIFEST):
    return json.loads(Path(path).read_text(encoding='utf-8'))


def _reviewed(entry):
    review = entry.get('review')
    if not isinstance(review, dict) or review.get('verdict') != 'approved':
        return False
    if not review.get('reviewerId') or review['reviewerId'] == entry.get('authorId'):
        raise ValueError('Common senses require an independent reviewer')
    if review.get('contentSha256') != entry_digest(entry):
        raise ValueError('Common-sense approval does not match authored content')
    try:
        checked = datetime.fromisoformat(review.get('reviewedAt', '').replace('Z', '+00:00'))
        if checked.tzinfo is None:
            raise ValueError
    except (TypeError, ValueError):
        raise ValueError('Common-sense review needs an actual zoned timestamp') from None
    return True


def published_word(entry, require_review=True):
    reviewed = _reviewed(entry)
    if require_review and not reviewed:
        raise ValueError('Independent common-sense review is still pending')
    word = deepcopy(entry['word'])
    if reviewed:
        word['content_status'] = 'reviewed'
        word['learning_status'] = 'ready'
    return word


def validate_common_senses(records, manifest, require_review=False):
    baseline = manifest.get('baseline', {})
    size = baseline.get('entryCount')
    if type(size) is not int or len(records) < size:
        raise ValueError('Common-sense stable baseline is missing')
    if digest('\n'.join(row['id'] for row in records[:size]).encode()) != baseline.get('idsSha256'):
        raise ValueError('Existing common-sense baseline IDs have changed')
    ids = [row['id'] for row in records]
    if len(set(ids)) != len(ids):
        raise ValueError('Existing input has duplicate IDs')
    entries = manifest.get('entries')
    if not isinstance(entries, list) or not entries:
        raise ValueError('Common-sense entries must be explicit')
    seen, meanings, sentences, sources = set(), set(), set(), set()
    prior_words = {row['word'] for row in records[:size]}
    for entry in entries:
        word, source, context = entry.get('word', {}), entry.get('source', {}), entry.get('secondContext', {})
        ident = word.get('id')
        if not isinstance(ident, str) or not ident or ident in seen or ident in ids[:size]:
            raise ValueError('Common senses need distinct new stable IDs')
        seen.add(ident)
        if word.get('word') not in prior_words:
            raise ValueError('This layer only adds senses of existing headwords')
        for key in ('word', 'part_of_speech', 'meaning_vi', 'definition_en', 'example_en', 'example_vi'):
            if not isinstance(word.get(key), str) or not word[key].strip():
                raise ValueError('Common-sense teaching content is incomplete')
        if any(not isinstance(k, str) or ':' in k or k.strip() != k or not isinstance(v, str) or
               '\n' in v or '\r' in v or v.strip() != v for k, v in word.items()):
            raise ValueError('Common-sense TXT fields must be single-line strings')
        # Existing headword-list membership is deliberately not inherited as a
        # selected-sense CEFR/frequency/pronunciation claim.
        if any(word.get(k, '') for k in ('level', 'ipa', 'frequency_zipf', 'frequency_source', 'source_fact_index')):
            raise ValueError('Common senses have no independently sourced sense-ranking or pronunciation metadata')
        meaning = (word['word'], word['part_of_speech'], word['meaning_vi'].casefold(), word['definition_en'].casefold())
        if meaning in meanings or any(row['word'] == word['word'] and row.get('part_of_speech') == word['part_of_speech'] and
                (row.get('definition_en', '').casefold() == word['definition_en'].casefold() or
                 row.get('meaning_vi', '').casefold() == word['meaning_vi'].casefold()) for row in records[:size]):
            raise ValueError('Common-sense meaning duplicates an existing entry')
        meanings.add(meaning)
        if context.get('wordId') != ident or context.get('authorId') != entry.get('authorId'):
            raise ValueError('Second common-sense context is bound to the wrong author or ID')
        for key in ('en', 'vi', 'phrase', 'phraseExplanation'):
            if not isinstance(context.get(key), str) or not context[key].strip():
                raise ValueError('Second common-sense context is incomplete')
        if context['phrase'].casefold() not in context['en'].casefold():
            raise ValueError('Common-sense illustrative phrase is not in the context')
        for sentence in (word['example_en'], context['en']):
            if sentence.casefold() in sentences:
                raise ValueError('Common-sense contexts must be distinct')
            sentences.add(sentence.casefold())
            if not re.search(r'(?<!\w)' + re.escape(word['word']) + r'(?!\w)', sentence, re.I):
                raise ValueError('Common-sense context must contain its exact answer')
        if word['example_vi'] == context['vi']:
            raise ValueError('Common-sense translations must be distinct')
        url = urlsplit(source.get('url', ''))
        if url.scheme != 'https' or url.netloc != 'www.oxfordlearnersdictionaries.com' or not url.path.startswith('/definition/american_english/') or url.query or url.fragment:
            raise ValueError('Common-sense source must identify the exact American article')
        if source.get('status') != 200 or not source.get('title', '').startswith(word['word'] + ' ' + word['part_of_speech'] + ' - Definition,'):
            raise ValueError('Common-sense receipt does not identify its headword/POS')
        for key in ('sha256', 'selectedDefinitionSha256'):
            if not re.fullmatch('[a-f0-9]{64}', source.get(key, '')):
                raise ValueError('Common-sense source needs exact body and selected-definition hashes')
        if not source.get('selectedDefinitionId') or source.get('sourceIdentity') != source['selectedDefinitionId'] or not source.get('senseBlockId'):
            raise ValueError('Common-sense source needs its exact selected definition ID')
        expected_source = 's-' + digest((source['url'] + '\n' + source['sha256'] + '\n' + source['sourceIdentity']).encode())[:16]
        expected_receipt = 'r-' + digest((source['url'] + '\n' + source['sha256'] + '\n' + source['checkedAt']).encode())[:20]
        if source.get('sourceId') != expected_source or source.get('receiptId') != expected_receipt or context.get('sourceId') != expected_source:
            raise ValueError('Common-sense context/source/receipt identities conflict')
        if expected_source in sources:
            raise ValueError('Same selected source sense was authored twice')
        sources.add(expected_source)
        datetime.fromisoformat(source['checkedAt'].replace('Z', '+00:00'))
        if entry.get('contentSha256') != entry_digest(entry):
            raise ValueError('Common-sense authored content hash is stale')
        published_word(entry, require_review)
    return {'entries': len(entries), 'headwords': len({e['word']['word'] for e in entries}),
            'contexts': 2 * len(entries), 'approved': sum(_reviewed(e) for e in entries)}


def apply_common_senses(records, manifest=None, require_review=True):
    """Append only absent reviewed rows; preserve existing fields and ID order.

    Only ID order guards the historic baseline during replay. The baseline
    vocabulary hash records the inspected source, allowing independently owned
    editorial fixes to replay first without resetting their fields/versions.
    Existing declared fields must agree; additional runtime/history fields are
    preserved. No sourceVersion/wordVersion/user data is created or reset here.
    """
    manifest = manifest or load_common_senses()
    # Strict declared-tail validation makes reordering or foreign additions a
    # visible conflict. Nothing is silently discarded to make replay succeed.
    separate_common_senses(records, manifest, require_review)
    result = deepcopy(records)
    by_id = {row['id']: row for row in result}
    for entry in manifest['entries']:
        word = published_word(entry, require_review)
        existing = by_id.get(word['id'])
        if existing is not None:
            if any(existing.get(key, '') != value for key, value in word.items()):
                raise ValueError('An appended common sense conflicts with its authoring record')
            continue
        result.append(word)
        by_id[word['id']] = word
    return result


def separate_common_senses(records, manifest=None, require_review=True):
    """Validate/remove only this declared tail before replaying older overlays.

    Short historical inputs stay unchanged. Once the stable 5,586-ID prefix
    exists, an unexpected/reordered tail is an error rather than data to drop.
    """
    manifest = manifest or load_common_senses()
    size = manifest['baseline']['entryCount']
    if len(records) < size:
        return deepcopy(records), []
    validate_common_senses(records, manifest, require_review)
    tail = records[size:]
    declared = [published_word(entry, require_review) for entry in manifest['entries']]
    if len(tail) > len(declared) or [row['id'] for row in tail] != [row['id'] for row in declared[:len(tail)]]:
        raise ValueError('Unexpected or reordered records after the common-sense baseline')
    for actual, expected in zip(tail, declared):
        if any(actual.get(key, '') != value for key, value in expected.items()):
            raise ValueError('An appended common sense conflicts with its authoring record')
    return deepcopy(records[:size]), deepcopy(tail)


def add_provenance(documents, records, text, manifest=None):
    manifest = manifest or load_common_senses()
    size = manifest['baseline']['entryCount']
    if len(records) < size:
        return documents
    _, tail = separate_common_senses(records, manifest)
    if len(tail) != len(manifest['entries']):
        raise ValueError('Common-sense provenance requires every reviewed addition')
    summary = {
        'reviewId': manifest['authoringId'], 'date': manifest['date'],
        'canonicalVocabularySha256': digest(text.encode()),
        'baseline': deepcopy(manifest['baseline']),
        'addedEntries': len(tail),
        'scope': manifest['scope'],
        'manifest': {'path': str(DEFAULT_MANIFEST.relative_to(ROOT)),
                     'sha256': digest(DEFAULT_MANIFEST.read_bytes())},
    }
    for document in documents.values():
        if isinstance(document, dict):
            document['commonSenses'] = deepcopy(summary)
    documents['common-senses-provenance.json'] = {
        **summary,
        'method': 'Independent editorial review of selected American dictionary meanings; original bilingual teaching contexts. No sense-level CEFR, frequency, pronunciation, or publisher approval of the authored examples is inferred.',
        'entries': [{
            'word': published_word(entry),
            'source': {key: value for key, value in entry['source'].items()
                       if key not in ('cachedBodyPaths', 'cachedReceiptPaths')},
            'authorId': entry['authorId'],
            'review': deepcopy(entry['review']),
        } for entry in manifest['entries']],
    }
    return documents


class _SelectedDefinition(HTMLParser):
    def __init__(self, ident):
        super().__init__(convert_charrefs=True)
        self.ident, self.depth, self.parts = ident, 0, []
    def handle_starttag(self, tag, attrs):
        if dict(attrs).get('id') == self.ident:
            self.depth = 1
        elif self.depth and tag not in {'area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'}:
            self.depth += 1
    def handle_endtag(self, tag):
        if self.depth:
            self.depth -= 1
    def handle_data(self, value):
        if self.depth:
            self.parts.append(value)


def verify_cached_sources(manifest):
    verified = set()
    for entry in manifest['entries']:
        source = entry['source']
        bodies = [Path(p) for p in source.get('cachedBodyPaths', []) if Path(p).is_file()]
        body = next((p for p in bodies if digest(p.read_bytes()) == source['sha256']), None)
        if body is None:
            raise ValueError('No matching retained body for ' + entry['word']['id'])
        receipts = [json.loads(Path(p).read_text()) for p in source.get('cachedReceiptPaths', []) if Path(p).is_file()]
        if not any(all(receipt.get(k) == source.get(k) for k in ('url','status','title','checkedAt','sha256')) for receipt in receipts):
            raise ValueError('No matching retained receipt for ' + entry['word']['id'])
        parser = _SelectedDefinition(source['selectedDefinitionId'])
        parser.feed(body.read_text())
        selected = ' '.join(''.join(parser.parts).split())
        if digest(selected.encode()) != source['selectedDefinitionSha256']:
            raise ValueError('Selected definition anchor/hash mismatch for ' + entry['word']['id'])
        verified.add(source['sourceId'])
    return len(verified)


def package_contexts(manifest, prior_evidence):
    """Derive runtime rows from the exact context already covered by peer review."""
    compiler = runpy.run_path(str(ROOT / 'scripts/compile-usage-contexts.py'))
    evidence, rows = deepcopy(prior_evidence), []
    for entry in manifest['entries']:
        if not _reviewed(entry):
            raise ValueError('An unreviewed common context cannot be packaged')
        source, review = entry['source'], entry['review']
        row = deepcopy(entry['secondContext'])
        compiler['validate_text'](row, published_word(entry))
        row.update({
            'reviewerId': review['reviewerId'], 'reviewedAt': review['reviewedAt'],
            'contentSha256': compiler['digest'](row),
        })
        rows.append(row)
        receipt = {
            'url': source['url'], 'title': 'Oxford Learner’s Dictionaries',
            'status': source['status'], 'checkedAt': source['checkedAt'],
            'sha256': source['sha256'], 'scope': 'lexical-meaning-only',
            'verification': 'cached-body-hash',
        }
        existing = evidence['receipts'].get(source['receiptId'])
        if existing is not None and existing != receipt:
            raise ValueError('A common-sense receipt conflicts with retained evidence')
        evidence['receipts'][source['receiptId']] = receipt
        sense = {
            'wordId': entry['word']['id'], 'headword': entry['word']['word'],
            'partOfSpeech': entry['word']['part_of_speech'],
            'meaningVi': entry['word']['meaning_vi'],
            'receiptId': source['receiptId'], 'senseId': source['sourceIdentity'],
        }
        existing = evidence['senses'].get(source['sourceId'])
        if existing is not None and existing != sense:
            raise ValueError('A common-sense source identity is already bound to another meaning')
        evidence['senses'][source['sourceId']] = sense
    return rows, evidence


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--manifest', type=Path, default=DEFAULT_MANIFEST)
    parser.add_argument('--input', type=Path, default=ROOT / 'public/data/vocabulary.txt')
    parser.add_argument('--require-reviewed', action='store_true')
    parser.add_argument('--verify-cached-sources', action='store_true')
    parser.add_argument('--output', type=Path, default=Path('/tmp/jeongyeon-common-senses.preview.txt'))
    parser.add_argument('--write', action='store_true', help='Explicitly append to canonical TXT and package the reviewed contexts/metadata')
    args = parser.parse_args()
    if not args.write and args.output.resolve() == args.input.resolve():
        parser.error('A preview must not replace its input TXT')
    if args.write and args.manifest.resolve() != DEFAULT_MANIFEST.resolve():
        parser.error('Publication must use the committed authoring manifest')
    manifest = load_common_senses(args.manifest)
    before = args.input.read_bytes()
    records = read_records(args.input)
    require_review = args.require_reviewed or args.write
    summary = validate_common_senses(records, manifest, require_review)
    result = apply_common_senses(records, manifest, require_review)
    if args.verify_cached_sources or args.write:
        summary['verifiedSelectedSources'] = verify_cached_sources(manifest)
    text = serialize_records(result)
    if args.output.resolve() == (ROOT / 'public/data/vocabulary.txt').resolve() and not args.write:
        parser.error('Replacing canonical TXT requires --write')
    if args.write:
        canonical = ROOT / 'public/data/vocabulary.txt'
        if args.input.resolve() != canonical.resolve():
            parser.error('Publication must read the current canonical TXT')
        size = manifest['baseline']['entryCount']
        baseline_bytes = serialize_records(records[:size]).encode()
        if digest(baseline_bytes) != manifest['baseline']['vocabularySha256']:
            raise ValueError('The original 5,586 records changed bytes; refusing to append')
        if not text.encode().startswith(baseline_bytes):
            raise ValueError('Common-sense addition would rewrite the stable byte prefix')
        usage_dir = ROOT / 'data/usage-contexts'
        context_rows, evidence = package_contexts(manifest, json.loads((usage_dir/'evidence.json').read_text()))
        updater = runpy.run_path(str(ROOT / 'scripts/apply-source-update.py'))
        data_dir = ROOT / 'public/data'
        documents = updater['update_provenance'](result, text, updater['load_source_update'](), *[
            json.loads((data_dir/name).read_text()) for name in
            ('oxford-provenance.json', 'frequency-provenance.json', 'content-review-provenance.json')])
        coverage = json.loads((usage_dir/'coverage.json').read_text())
        old_rows = [row for path in usage_dir.glob('range-*.json') if path.name != 'range-7.json'
                    for row in json.loads(path.read_text())]
        coverage.update({
            'total': len(result), 'authored': len(old_rows)+len(context_rows),
            'peerReviewedReady': len(old_rows)+len(context_rows),
            'sourceReceipts': len(evidence['receipts']),
            'cachedHashVerified': sum(evidence['receipts'][evidence['senses'][row['sourceId']]['receiptId']]['verification'] == 'cached-body-hash'
                                      for row in old_rows + context_rows),
        })
        if args.input.read_bytes() != before:
            raise RuntimeError('Canonical TXT changed during preparation; rerun against latest file')
        canonical.write_text(text, encoding='utf-8')
        for name, document in documents.items():
            (data_dir/name).write_text(json.dumps(document, ensure_ascii=False, indent=2)+'\n')
        (data_dir/'vocabulary-version.json').write_text(json.dumps({
            'version': digest(text.encode()), 'entryCount': len(result), 'bytes': len(text.encode())}, indent=2)+'\n')
        for name, document in (('range-7.json',context_rows), ('evidence.json',evidence), ('coverage.json',coverage)):
            if name == 'evidence.json':
                # Keep existing one-record-per-line evidence byte formatting;
                # appending 36 senses must not reformat thousands of receipts.
                compact = lambda value: json.dumps(value, ensure_ascii=False, separators=(',', ':'))
                sections = ['  '+compact(key)+':{\n'+',\n'.join(
                    '    '+compact(ident)+':'+compact(value) for ident, value in section.items())+'\n  }'
                    for key, section in document.items()]
                output = '{\n'+',\n'.join(sections)+'\n}\n'
            else:
                output = json.dumps(document, ensure_ascii=False, indent=2)+'\n'
            (usage_dir/name).write_text(output)
    else:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(text, encoding='utf-8')
    summary.update({'existingEntries': len(records), 'resultEntries': len(result),
                    'addedEntries': len(result)-len(records), 'mode': 'write' if args.write else 'read-only preview',
                    'resultSha256': digest(serialize_records(result).encode())})
    print(json.dumps(summary, ensure_ascii=False, indent=2))

if __name__ == '__main__':
    main()
