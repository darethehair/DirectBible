"""Regression: editorial LXX shard renames must not break unchanged MT plans."""
import base64
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'integration'))
from reading_plan_binding import bind_plan_index, mt_navigation_digest, sha

def encoded(value):
    return json.dumps(value, separators=(',', ':')).encode()

class ReadingPlanBindingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.ids=[f'mt/wlc/Test/1/{i}' for i in range(1,23214)]
        cls.counts={ref:10 for ref in cls.ids}
        cls.idx={'navigation':[{'id':ref} for ref in cls.ids]+[{'id':'lxx/swete/Test/1/1'}],
                 'parts':{'verses':[{'file':'old'}]}}
        cls.weights={'schema':1,'sourceIndexSHA256':sha(encoded(cls.idx)),
                     'sourceMTNavigationSHA256':mt_navigation_digest(cls.ids),
                     'encoding':'uint8-base64-native-order',
                     'bytes':base64.b64encode(bytes(cls.counts.values())).decode()}
        cls.shell=b'PREFIX dbPlanFrame.srcdoc='+encoded('const planWeightData='+encoded(cls.weights).decode()+';')+b'; SUFFIX'

    def test_lxx_rename_rebinds_exact_index_and_preserves_weights(self):
        idx=dict(self.idx,parts={'verses':[{'file':'new'}]})
        result,receipt=bind_plan_index(self.shell,encoded(idx),self.counts)
        self.assertEqual(result,self.shell.replace(self.weights['sourceIndexSHA256'].encode(),sha(encoded(idx)).encode()))
        self.assertEqual(receipt['sourceIndexSHA256'],sha(encoded(idx)))
        self.assertEqual(receipt['mtRecords'],23213)

    def test_changed_mt_count_fails_closed(self):
        counts=dict(self.counts);counts[self.ids[3]]=11
        with self.assertRaisesRegex(ValueError,'word weights changed'):
            bind_plan_index(self.shell,encoded(self.idx),counts)

    def test_changed_mt_order_fails_even_with_identical_weights(self):
        idx=dict(self.idx,navigation=list(self.idx['navigation']))
        idx['navigation'][0],idx['navigation'][1]=idx['navigation'][1],idx['navigation'][0]
        with self.assertRaisesRegex(ValueError,'native order changed'):
            bind_plan_index(self.shell,encoded(idx),self.counts)

    def test_missing_mt_id_fails(self):
        counts=dict(self.counts);counts.pop(self.ids[-1])
        with self.assertRaisesRegex(ValueError,'native inventory changed'):
            bind_plan_index(self.shell,encoded(self.idx),counts)
