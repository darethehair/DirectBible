"""Exercise the literal title repair in the same sequence as production staging."""
from collections import Counter
from copy import deepcopy
import gzip
import json
from pathlib import Path
import runpy
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
INTEGRATION = ROOT / 'integration'
sys.path.insert(0, str(INTEGRATION))
from mt_titles import ADONAI_METADATA, apply_names, repair_mt_literal_metadata
sys.path.pop(0)


class LiteralTitleStageTest(unittest.TestCase):
    def test_pinned_title_and_pronoun_repair_once_after_names(self):
        # Use the real immutable input, not a post-editorial release fixture.
        sys.path.insert(0, str(INTEGRATION))
        try:
            stage = runpy.run_path(str(INTEGRATION / 'apply-editorial.py'))
        finally:
            sys.path.pop(0)
        root = ROOT / 'preservation/reader-baseline/ot/corpus'
        if not root.is_dir():
            # Local targeted replay downloads these exact same pinned shards.
            root = ROOT / 'raw'
        expected = set(ADONAI_METADATA) | {'mt/wlc/Isa/19/17'}
        shards = (
            'verses-6607aa221bca5bb5b41aca9ab6677b88d87981c609d1279362fcd80c03809010.json.gz',
            'verses-5784cd571d18ff7423044a7755685825e5beec89bc0df82200af100b5c849316.json.gz',
            'verses-cb9ac820ed8b0d0a2ef3d0c32dc002f853c96da7c54f92ad2e6d870c1545ef8e.json.gz',
        )
        # Assert shard identity, source alignment, and the exact staged call sequence.
        tally = Counter()
        seen = set()
        for name in shards:
            raw = (root / name).read_bytes()
            self.assertEqual(stage['sha'](raw), name[7:71])
            for v in json.loads(gzip.decompress(raw)):
                if v['id'] not in expected:
                    continue
                apply_names(v, stage['rewrite'], stage['require'], tally)
                before = deepcopy(v)
                self.assertTrue(repair_mt_literal_metadata(v, stage['rewrite'], stage['require'], tally))
                stage['validate_ot'](v)
                stage['verify_literal_annotation_boundary'](v)
                self.assertEqual(before['layers']['direct'], v['layers']['direct'])
                self.assertEqual(before['source_tokens'], v['source_tokens'])
                self.assertEqual(before['source_text'], v['source_text'])
                seen.add(v['id'])
        self.assertEqual(seen, expected)
        self.assertEqual(tally['literal', 'Adonai title metadata removed'], 16)
        self.assertEqual(tally['literal', 'Object pronoun suffix metadata removed'], 1)


if __name__ == '__main__':
    unittest.main()
