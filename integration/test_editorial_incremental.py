import gzip
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import editorial_incremental as m

REF = "lxx/swete/Ps/110/2"
OTHER = "mt/wlc/Ps/111/2"

def row(ref, text="old"):
    return {"id":ref, "source_text":"original",
            "layers":{"direct":{"text":text}, "literal":{"text":"literal"},
                      "transliteration":{"text":"x"}},
            "edges":[{"source_ids":["s1"],"target_ids":["d1"]}], "accounting":[]}

def write(root, records, *, nav="same", worker=""):
    corpus = root / "ot/corpus"
    corpus.mkdir(parents=True, exist_ok=True)
    raw = gzip.compress(json.dumps(records).encode(),mtime=0)
    name = "verses-"+m.digest(raw)+".json.gz"
    (corpus/name).write_bytes(raw)
    index = json.dumps({"parts":{"verses":[{"file":name,"count":len(records)}],
                                  "correspondence":[]},"navigation":nav}).encode()
    (root/m.INDEX).write_bytes(index)
    (root/m.SW).write_text("corpus/"+name+" -aidbt-"+m.digest(index)[:16]+worker)
    (root/"nt").mkdir(exist_ok=True)
    (root/"nt/app.js").write_text("same")

class TestPlan(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.before=Path(self.tmp.name)/"before"
        self.after=Path(self.tmp.name)/"after"
        self.old=row(REF)
        self.new=row(REF,"new")
        self.expected={REF:{"before":m.row_digest(self.old),"after":m.row_digest(self.new)}}
        self.build()
    def build(self, records=None, **kw):
        write(self.before,[self.old,row(OTHER)])
        write(self.after,records if records is not None else [self.new,row(OTHER)],**kw)
    def plan(self):
        return m.plan(self.before,self.after,self.expected)
    def test_eligible(self):
        self.assertEqual(self.plan(),{REF})
    def test_wrong_surface(self):
        self.build([row(REF,"wrong"),row(OTHER)])
        with self.assertRaises(m.FullRequired): self.plan()
    def test_extra_reverse_owner(self):
        faulty=row(REF,"new")
        faulty["edges"][0]["source_ids"].append("s2")
        self.build([faulty,row(OTHER)])
        with self.assertRaises(m.FullRequired): self.plan()
    def test_source_fault(self):
        faulty=row(REF,"new")
        faulty["source_text"]="altered"
        self.build([faulty,row(OTHER)])
        self.expected[REF]["after"]=m.row_digest(faulty)
        with self.assertRaises(m.FullRequired): self.plan()
    def test_extra_verse_change(self):
        self.build([self.new,row(OTHER,"unexpected")])
        with self.assertRaises(m.FullRequired): self.plan()
    def test_shared_engine_fault(self):
        (self.after/"nt/app.js").write_text("changed")
        with self.assertRaises(m.FullRequired): self.plan()
    def test_navigation_fault(self):
        self.build(nav="different")
        with self.assertRaises(m.FullRequired): self.plan()
    def test_service_worker_fault(self):
        self.build(worker="changed")
        with self.assertRaises(m.FullRequired): self.plan()
    def test_corrupt_chunk(self):
        part=m.index(self.after)[1][0]
        (self.after/"ot/corpus"/part["file"]).write_bytes(b"fault")
        with self.assertRaises(m.FullRequired): self.plan()
    def test_missing_expectation(self):
        self.expected={}
        with self.assertRaises(m.FullRequired): self.plan()
    def test_non_english_layer_change(self):
        faulty=row(REF,"new")
        faulty["layers"]["transliteration"]["text"]="changed"
        self.build([faulty,row(OTHER)])
        self.expected[REF]["after"]=m.row_digest(faulty)
        with self.assertRaises(m.FullRequired): self.plan()
    def test_removed_verse(self):
        self.build([self.new])
        with self.assertRaises(m.FullRequired): self.plan()
    def test_native_split_reference_forms(self):
        for ref in ('lxx/swete/Gen/3/1/p1','lxx/swete/1Kgs/2/35I','lxx/swete/1Kgs/2/46j/p1'):
            self.assertIsNotNone(m.REF.fullmatch(ref))
        for ref in ('lxx/swete/Gen/3/1/src/1/1','lxx/swete/Gen/3/1/p0','lxx/swete/Gen/3/1/unknown'):
            self.assertIsNone(m.REF.fullmatch(ref))
    def test_actual_case_inventory(self):
        ns,_=m.browser_parts()
        result=m.select_tables(ns,{REF})
        self.assertIn(REF,result["SCOPED_ARTICLES_AND_DATIVE_CASES"])
        with self.assertRaises(m.FullRequired): m.select_tables(ns,{"lxx/swete/Gen/999/999"})

class TestFallback(unittest.TestCase):
    def test_preflight_failure_cannot_pass_reduced_job(self):
        from types import SimpleNamespace
        with patch.object(m,"prepare",side_effect=m.FullRequired("fault")), patch.object(m.subprocess,"run") as full:
            with self.assertRaises(m.FullRequired):
                m.run_checks(SimpleNamespace(require_targeted=True))
            full.assert_not_called()
    def test_explicit_full_runs_original(self):
        from types import SimpleNamespace
        with patch.object(m,"verify_module"), patch.object(m.subprocess,"run") as full:
            m.run_checks(SimpleNamespace(full=True))
            full.assert_called_once()
    def test_no_receipt_runs_original(self):
        from types import SimpleNamespace
        fake=SimpleNamespace(check=lambda *_:False,fingerprint=lambda *_:"digest")
        args=SimpleNamespace(full=False,before=Path("before"),after=Path("after"),
                             baseline_marker=Path("missing"),base_revision="a"*40,
                             candidate_revision="b"*40)
        with patch.object(m,"repository_scope"), patch.object(m,"verify_module",return_value=fake), patch.object(m.subprocess,"run") as full:
            m.run_checks(args)
            self.assertEqual(full.call_count,1)
            self.assertTrue(full.call_args.kwargs["check"])
            self.assertTrue(full.call_args.args[0][-1].endswith("editorial-browser.py"))

if __name__=="__main__":
    unittest.main()
