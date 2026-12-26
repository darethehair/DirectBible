import importlib.util,os,shutil,tempfile,unittest
from pathlib import Path
here=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('verify',here/'integration/verify-stage-equivalence.py')
v=importlib.util.module_from_spec(spec);spec.loader.exec_module(v)
class Proof(unittest.TestCase):
 def setup_pair(self):
  tmp=tempfile.TemporaryDirectory();self.addCleanup(tmp.cleanup);a=Path(tmp.name)/'a';b=Path(tmp.name)/'b';a.mkdir()
  (a/'data').mkdir();(a/'data'/'chapter.json.gz').write_bytes(b'exact native chapter')
  (a/'index.html').write_text('<html>exact shell</html>');shutil.copytree(a,b);return a,b
 def test_exact(self):
  a,b=self.setup_pair();self.assertEqual(v.check(a,b),2)
 def test_changed_bytes(self):
  a,b=self.setup_pair();(b/'data'/'chapter.json.gz').write_bytes(b'altered native chapter')
  with self.assertRaises(ValueError):v.check(a,b)
 def test_missing(self):
  a,b=self.setup_pair();(b/'index.html').unlink()
  with self.assertRaises(ValueError):v.check(a,b)
 def test_extra(self):
  a,b=self.setup_pair();(b/'disputed.jpg').write_bytes(b'extra')
  with self.assertRaises(ValueError):v.check(a,b)
 def test_mode(self):
  a,b=self.setup_pair();(b/'index.html').chmod(0o755)
  with self.assertRaises(ValueError):v.check(a,b)
 def test_symlink(self):
  a,b=self.setup_pair();(b/'index.html').unlink();(b/'index.html').symlink_to(a/'index.html')
  with self.assertRaises(ValueError):v.check(a,b)
 def test_empty(self):
  a,b=self.setup_pair();shutil.rmtree(b);b.mkdir()
  with self.assertRaises(ValueError):v.check(a,b)
if __name__=='__main__':unittest.main(verbosity=2)
