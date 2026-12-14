import gzip
import hashlib
import json
import sys
import tempfile
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tools"))
from verify_import import ot_files, digest, verify_nt_identity

class CorpusTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name)
        self.verse={"id":"lxx/swete-old-greek/Dan/4/14a","native_reference":"Daniel 4:14a","source_tokens":[],"layers":{},"edges":[]}
        self.index={"format":1,"navigation":[{k:self.verse[k] for k in ("id","native_reference")}],"parts":{"verses":[self.part("verses",[self.verse],book="Dan")],"correspondence":[self.part("correspondence",[{"id":"example"}])]}}
        self.save()
    def part(self,field,rows,**extra):
        raw=gzip.compress(json.dumps(rows).encode(),mtime=0)
        name=field+"-"+hashlib.sha256(raw).hexdigest()+".json.gz"
        (self.root/name).write_bytes(raw)
        return dict(file=name,count=len(rows),**extra)
    def save(self):
        (self.root/"index.json").write_text(json.dumps(self.index))
        self.sha=digest(self.root/"index.json")
    def test_unknown_preserved_revision(self):
        with self.assertRaisesRegex(ValueError,"Unknown preserved NT revision"):
            verify_nt_identity(self.root,"0"*40,preserved=True)
    def test_valid(self):
        before={p.name:digest(p) for p in self.root.iterdir()}
        paths,count=ot_files(self.root,self.sha)
        self.assertEqual(count,1)
        self.assertEqual(set(paths),set(before))
        self.assertEqual(before,{p.name:digest(p) for p in self.root.iterdir()})
    def test_bad_index(self):
        with self.assertRaises(ValueError): ot_files(self.root,"0"*64)
    def test_bad_part(self):
        (self.root/self.index["parts"]["verses"][0]["file"]).write_bytes(b"bad")
        with self.assertRaises(ValueError): ot_files(self.root,self.sha)
    def test_duplicate_native_id(self):
        self.index["navigation"]*=2
        self.save()
        with self.assertRaises(ValueError): ot_files(self.root,self.sha)
    def test_wrong_reference(self):
        self.index["navigation"][0]["native_reference"]="Daniel 4:14"
        self.save()
        with self.assertRaises(ValueError): ot_files(self.root,self.sha)
    def test_wrong_count(self):
        self.index["parts"]["verses"][0]["count"]=2
        self.save()
        with self.assertRaises(ValueError): ot_files(self.root,self.sha)

if __name__=="__main__":
    unittest.main()
