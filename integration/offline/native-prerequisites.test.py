import hashlib, json, tempfile, unittest
from pathlib import Path
from native_prerequisites import native_worker_receipt, package_native_prerequisites
sha=lambda b:hashlib.sha256(b).hexdigest()

class NativePrerequisitesTest(unittest.TestCase):
    def setUp(self):
        self.idx=sha(b'new index')
        partsha=sha(b'new shard')
        self.part='ot/corpus/verses-'+partsha+'.json.gz'
        self.nt='nt/data/matthew/01.json.gz'
        self.data={'ot/corpus/index.json':self.idx,self.part:partsha,
                   'nt/data/books.json':sha(b'books'),'nt/scripture-index.json':sha(b'nt index'),self.nt:sha(b'nt')}
        self.inventory={'files':[{'path':p,'sha256':h,'category':'MT & LXX text' if p.startswith('ot/') else 'NT text'} for p,h in self.data.items()]}
        self.workers={'ot/sw.js':("const CACHE='startup-aidbt-"+self.idx[:16]+"';\nconst DATA_FILES="+
                              json.dumps(['corpus/index.json',self.part.removeprefix('ot/')])+';\n').encode(),
                      'nt/sw.js':b"const ASSETS=['data/books.json','scripture-index.json','data/matthew/01.json'];"}
        self.hashes={**self.data,**{p:sha(b) for p,b in self.workers.items()}}
    def test_exact_payload_not_final_mutation(self):
        with tempfile.TemporaryDirectory() as td:
            stage=Path(td)/'stage'; artifact=Path(td)/'artifact';stage.mkdir();artifact.mkdir()
            for p,b in self.workers.items():
                f=stage/p;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(b)
            (stage/'offline-inventory.json').write_text(json.dumps(self.inventory))
            # NT worker already in adapter artifact; OT worker omitted.
            (artifact/'nt').mkdir();(artifact/'nt/sw.js').write_bytes(self.workers['nt/sw.js'])
            receipt=package_native_prerequisites(stage,artifact,self.hashes,'exact-source')
            self.assertEqual((artifact/'ot/sw.js').read_bytes(),self.workers['ot/sw.js'])
            self.assertEqual(receipt['workers']['ot/sw.js']['dependencies']['ot/corpus/index.json'],self.idx)
            self.assertIn(self.nt,receipt['workers']['nt/sw.js']['dependencies'])
            self.assertEqual((stage/'ot/sw.js').read_bytes(),self.workers['ot/sw.js'])
            self.assertEqual(json.loads((artifact/'native-prerequisites.json').read_text()),receipt)
    def test_stale_index_cache_name(self):
        old=self.workers['ot/sw.js'].replace(self.idx[:16].encode(),b'0'*16)
        with self.assertRaisesRegex(ValueError,'cache identity'):
            native_worker_receipt({**self.workers,'ot/sw.js':old},self.inventory,{**self.hashes,'ot/sw.js':sha(old)})
    def test_stale_shard(self):
        old=self.workers['ot/sw.js'].replace(self.part.removeprefix('ot/').encode(),b'corpus/verses-'+b'0'*64+b'.json.gz')
        with self.assertRaisesRegex(ValueError,'inventory mismatch'):
            native_worker_receipt({**self.workers,'ot/sw.js':old},self.inventory,{**self.hashes,'ot/sw.js':sha(old)})
    def test_missing_nt_data(self):
        hashes=self.hashes.copy();hashes.pop(self.nt)
        with self.assertRaisesRegex(ValueError,'dependency missing'):
            native_worker_receipt(self.workers,self.inventory,hashes)
    def test_worker_mismatch(self):
        with self.assertRaisesRegex(ValueError,'Worker bytes'):
            native_worker_receipt(self.workers,self.inventory,{**self.hashes,'nt/sw.js':'0'*64})
    def test_worker_missing(self):
        with self.assertRaisesRegex(ValueError,'both native'):
            native_worker_receipt({'nt/sw.js':self.workers['nt/sw.js']},self.inventory,self.hashes)

if __name__=='__main__':unittest.main()
