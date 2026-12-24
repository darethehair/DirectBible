"""Ensure final speech overlay rejects wrong native bytes and touches only explicit files."""
import importlib.util
import shutil
import tempfile
import unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
INTEGRATION=ROOT/'integration'
spec=importlib.util.spec_from_file_location('stage_pronunciation',INTEGRATION/'stage-pronunciation.py')
module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
class PronunciationStageTests(unittest.TestCase):
    def fixture(self,tmp):
        root=Path(tmp);(root/'nt/gui-lab').mkdir(parents=True)
        shutil.copyfile(INTEGRATION/'index.html',root/'index.html')
        for rel in ('nt/audio-player.js','nt/live-greek.mjs','nt/gui-lab/player.generated.js'):
            shutil.copyfile(ROOT/'preservation/reader-baseline'/rel,root/rel)
        shutil.copyfile(INTEGRATION/'nt-stream-adapter.js',root/'nt/nt-stream-adapter.js')
        (root/'nt/sw.js').write_text("const CACHE='dgtbible-v168-aidbt-0000000000000000-gzip1-pin1';\n")
        (root/'nt/unchanged.txt').write_text('source or data must stay untouched')
        return root
    def test_overlay_is_exact_and_rejects_unexpected_input(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=self.fixture(tmp);original={p.relative_to(root).as_posix():p.read_bytes() for p in root.rglob('*') if p.is_file()}
            module.stage(root,INTEGRATION.resolve())
            after={p.relative_to(root).as_posix():p.read_bytes() for p in root.rglob('*') if p.is_file()}
            expected={'index.html','nt/audio-player.js','nt/live-greek.mjs','nt/gui-lab/player.generated.js','nt/nt-stream-adapter.js','nt/sw.js'}
            self.assertEqual(set(after),set(original));self.assertEqual({p for p in after if after[p]!=original[p]},expected)
            for rel in expected-{'index.html','nt/sw.js'}:
                self.assertEqual(after[rel],(INTEGRATION/'pronunciation'/Path(rel).name).read_bytes())
            self.assertIn(b'hebrewClarityInput',after['index.html'])
        with tempfile.TemporaryDirectory() as tmp:
            root=self.fixture(tmp);(root/'nt/live-greek.mjs').write_text('unexpected')
            before={p.relative_to(root).as_posix():p.read_bytes() for p in root.rglob('*') if p.is_file()}
            with self.assertRaisesRegex(ValueError,'Unexpected pronunciation baseline'):module.stage(root,INTEGRATION.resolve())
            self.assertEqual(before,{p.relative_to(root).as_posix():p.read_bytes() for p in root.rglob('*') if p.is_file()})
