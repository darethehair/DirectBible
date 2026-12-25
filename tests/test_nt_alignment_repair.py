"""Independent exact-verse regression for reviewed SBLGNT alignment repair."""
from copy import deepcopy
import importlib.util
import json
from pathlib import Path
import unittest

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('nt_alignment_repair',ROOT/'integration/nt_alignment_repair.py')
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

class NTScholarlyAlignmentRepair(unittest.TestCase):
    def setUp(self):
        self.plan=m.load_plan()
        self.row=next(x for x in self.plan['verse_changes'] if x['native_id']=='nt/john/1/34')
        self.verse=json.loads((ROOT/'tests/fixtures/john-1-34-v73.json').read_text())

    def test_exact_source_word_reading_and_inverse(self):
        before=self.verse
        after=m.transform(before,self.row)
        self.assertEqual(m.transform(after,self.row,reverse=True),before)
        self.assertEqual(before['greek'],after['greek'])
        self.assertEqual(before['dgt'],after['dgt'])
        self.assertEqual(before['alignment']['dgt'],after['alignment']['dgt'])
        self.assertEqual(after['alignment']['greek'][8]['text'],'ἐκλεκτὸς')
        self.assertEqual(after['alignment']['translit'][8]['text'],'eklektos')
        self.assertEqual(after['alignment']['greek'][8]['strongs'],'G1588')
        self.assertEqual(after['alignment']['greek'][8]['morph'],'A-NSM')
        self.assertEqual(after['alignment']['greek'][8]['ids'],after['alignment']['translit'][8]['ids'])
        self.assertEqual(self.row['changes'][0]['index_after'],['G1588','A-NSM','Chosen One'])

    def test_reject_unreviewed_change(self):
        for key in ('greek','dgt','literal'):
            altered=deepcopy(self.verse);altered[key]+='!'
            with self.assertRaises(ValueError):m.transform(altered,self.row)
        altered=deepcopy(self.verse);altered['alignment']['translit'][8]['ids']=['wrong']
        with self.assertRaises(ValueError):m.transform(altered,self.row)

    def test_plan_scope_and_immutability(self):
        rows=self.plan['verse_changes']
        self.assertEqual(len(rows),384)
        self.assertEqual(sum(r['roman_before']!=r['roman_after'] for x in rows for r in x['changes']),413)
        self.assertEqual(sum('index_after' in r for x in rows for r in x['changes']),62)
        self.assertEqual(sum('literal' in r for x in rows for r in x['changes']),13)

if __name__=='__main__':unittest.main()
