#!/usr/bin/env python3
"""Guard additive selected senses, real review gates and historic replay safety."""
from copy import deepcopy
import hashlib
import json
from pathlib import Path
import runpy
import unittest

from corpus_io import read_records, serialize_records

ROOT = Path(__file__).resolve().parents[1]
COMMON = runpy.run_path(str(ROOT/'scripts/apply-common-senses.py'))


class CommonSensesTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.manifest = COMMON['load_common_senses']()
        cls.words = read_records(ROOT/'public/data/vocabulary.txt')
        cls.baseline_size = cls.manifest['baseline']['entryCount']
        cls.prefix = cls.words[:cls.baseline_size]

    def test_exact_historic_bytes_still_precede_additions(self):
        original = serialize_records(self.prefix).encode()
        self.assertEqual(hashlib.sha256(original).hexdigest(), self.manifest['baseline']['vocabularySha256'])
        self.assertTrue((ROOT/'public/data/vocabulary.txt').read_bytes().startswith(original))
        result = COMMON['apply_common_senses'](self.prefix, self.manifest)
        self.assertEqual(result[:self.baseline_size], self.prefix)
        self.assertEqual(result, self.words)
        self.assertEqual(len(result), self.baseline_size+36)

    def test_replay_is_idempotent_and_does_not_modify_input(self):
        source = deepcopy(self.words)
        result = COMMON['apply_common_senses'](source, self.manifest)
        self.assertEqual(result, source)
        self.assertEqual(source, self.words)
        self.assertEqual(COMMON['apply_common_senses'](result, self.manifest), result)

    def test_missing_review_is_not_learning_ready(self):
        manifest = deepcopy(self.manifest)
        manifest['entries'][0]['review'] = None
        with self.assertRaisesRegex(ValueError, 'review'):
            COMMON['apply_common_senses'](self.prefix, manifest)

    def test_self_approval_and_stale_approval_cannot_publish(self):
        for mutate in (
            lambda e: e['review'].update(reviewerId=e['authorId']),
            lambda e: e['review'].update(contentSha256='0'*64),
        ):
            manifest = deepcopy(self.manifest)
            mutate(manifest['entries'][0])
            with self.assertRaises(ValueError):
                COMMON['apply_common_senses'](self.prefix, manifest)

    def test_authored_translation_edit_invalidates_old_review(self):
        manifest = deepcopy(self.manifest)
        entry = manifest['entries'][0]
        entry['secondContext']['vi'] = 'Một bản dịch đã thay đổi mà chưa được rà.'
        # Even updating the author hash cannot reuse the old reviewer approval.
        entry['contentSha256'] = COMMON['entry_digest'](entry)
        with self.assertRaisesRegex(ValueError, 'approval'):
            COMMON['apply_common_senses'](self.prefix, manifest)

    def test_changed_old_id_reordered_new_tail_and_foreign_tail_are_errors(self):
        cases = []
        changed = deepcopy(self.words)
        changed[0]['id'] = 'renamed-legacy-word'
        cases.append(changed)
        changed = deepcopy(self.words)
        changed[-1], changed[-2] = changed[-2], changed[-1]
        cases.append(changed)
        changed = deepcopy(self.words)
        changed.append({'id':'unknown-tail','word':'unknown'})
        cases.append(changed)
        for changed in cases:
            with self.assertRaises(ValueError):
                COMMON['apply_common_senses'](changed, self.manifest)

    def test_changed_declared_new_meaning_is_never_overwritten(self):
        changed = deepcopy(self.words)
        changed[-1]['meaning_vi'] = 'một nghĩa khác cần xem xét'
        with self.assertRaisesRegex(ValueError, 'conflicts'):
            COMMON['apply_common_senses'](changed, self.manifest)
        self.assertEqual(changed[-1]['meaning_vi'], 'một nghĩa khác cần xem xét')

    def test_non_owned_fields_survive_replay(self):
        changed = deepcopy(self.words)
        changed[0]['my_manual_note'] = 'Giữ ghi chú cũ.'
        changed[-1]['my_manual_note'] = 'Giữ ghi chú mới.'
        replay = COMMON['apply_common_senses'](changed, self.manifest)
        self.assertEqual(replay[0]['my_manual_note'], 'Giữ ghi chú cũ.')
        self.assertEqual(replay[-1]['my_manual_note'], 'Giữ ghi chú mới.')

    def test_source_identity_and_pronunciation_are_not_inferred(self):
        manifest = deepcopy(self.manifest)
        for entry in manifest['entries']:
            for key in ('level','ipa','frequency_zipf','source_fact_index'):
                self.assertFalse(COMMON['published_word'](entry).get(key))
            self.assertEqual(entry['source']['scope'], 'selected-meaning-and-POS')
        manifest['entries'][0]['source']['sourceIdentity'] = 'an-unrelated-source-sense'
        with self.assertRaises(ValueError):
            COMMON['validate_common_senses'](self.prefix, manifest, True)

    def test_independent_review_artifact_binds_every_published_entry(self):
        reviews = json.loads((ROOT/'data/authoring/common-senses-review-2026-11-01.json').read_text())
        by_id = {row['wordId']:row for row in reviews['entries']}
        for entry in self.manifest['entries']:
            review = by_id[entry['word']['id']]
            self.assertEqual(review['verdict'], 'approved')
            self.assertEqual(review['contentSha256'], COMMON['entry_digest'](entry))
            self.assertEqual(review['sourceBodySha256'], entry['source']['sha256'])
            self.assertEqual(review['selectedDefinitionSha256'], entry['source']['selectedDefinitionSha256'])
            self.assertTrue(all(review['checks'].values()))
        informal = next(e for e in self.manifest['entries'] if e['word']['id']=='get-verb-understand-01')
        self.assertEqual(informal['word']['register'], 'informal')

    def test_packaged_contexts_are_exact_reviewed_content_and_digest(self):
        evidence = json.loads((ROOT/'data/usage-contexts/evidence.json').read_text())
        rows, result = COMMON['package_contexts'](self.manifest, evidence)
        self.assertEqual(result, evidence)
        self.assertEqual(rows, json.loads((ROOT/'data/usage-contexts/range-7.json').read_text()))
        self.assertEqual(len(rows), 36)

    def test_heldout_meaning_choices_are_separately_reviewed(self):
        rows = json.loads((ROOT/'data/meaning-checks/common-senses.json').read_text())
        reviews = json.loads((ROOT/'data/meaning-checks/common-senses-review-2026-11-01.json').read_text())
        authors = {entry['word']['id']:entry for entry in self.manifest['entries']}
        reviews = {entry['id']:entry for entry in reviews['entries']}
        self.assertEqual({row['wordId'] for row in rows}, set(authors))
        self.assertEqual(len(rows), 36)
        for row in rows:
            entry = authors[row['wordId']]
            self.assertNotIn(row['en'], (entry['word']['example_en'],entry['secondContext']['en']))
            self.assertEqual(len({option['text'] for option in row['options']}),3)
            self.assertIn(row['correctOptionId'], {option['id'] for option in row['options']})
            authored = {key:value for key,value in row.items() if key not in ('review','contentSha256')}
            digest = hashlib.sha256(json.dumps(authored,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()).hexdigest()
            self.assertEqual(digest, row['contentSha256'])
            self.assertEqual(reviews[row['id']]['contentSha256'],digest)
            self.assertNotEqual(row['review']['reviewerId'],row['authorId'])

    def test_old_source_overlay_replays_without_losing_new_tail(self):
        updater = runpy.run_path(str(ROOT/'scripts/apply-source-update.py'))
        result = updater['apply_source_update'](self.words,updater['load_source_update']())
        self.assertEqual(serialize_records(result),serialize_records(self.words))

    def test_old_essential_overlay_replays_without_losing_new_tail(self):
        essential = runpy.run_path(str(ROOT/'scripts/apply-essential-senses.py'))
        result = essential['apply_essential_senses'](self.words)
        self.assertEqual(serialize_records(result),serialize_records(self.words))


if __name__ == '__main__':
    unittest.main()
