import importlib.util, tempfile, unittest, zipfile
from pathlib import Path
spec=importlib.util.spec_from_file_location("release",Path(__file__).resolve().parents[1]/"integration/release.py")
r=importlib.util.module_from_spec(spec)
spec.loader.exec_module(r)

class ReleaseTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name)
        self.site=self.root/"site"
        self.site.mkdir()
        for name in r.REQUIRED:
            p=self.site/name
            p.parent.mkdir(parents=True,exist_ok=True)
            p.write_text(name)
        self.rev="a"*40
        r.manifest(self.site,self.rev)
    def archive(self):
        out=self.root/"release.zip"
        with zipfile.ZipFile(out,"w") as z:
            for p in self.site.rglob("*"):
                if p.is_file(): z.write(p,"prefix/"+p.relative_to(self.site).as_posix())
        return out
    def test_install_update_rollback(self):
        dest=self.root/"installed"
        r.install(dest,self.archive(),self.rev)
        self.assertEqual(r.verify(dest)["revision"],self.rev)
        (dest/"local.txt").write_text("user data")
        (self.site/"index.html").write_text("new")
        rev="b"*40
        r.manifest(self.site,rev)
        r.install(dest,self.archive(),rev)
        self.assertEqual(r.verify(dest)["revision"],rev)
        self.assertEqual((self.root/"installed.previous/local.txt").read_text(),"user data")
        r.rollback(dest)
        self.assertEqual((dest/"local.txt").read_text(),"user data")
    def test_corrupt_update_rejected(self):
        dest=self.root/"installed"
        r.install(dest,self.archive(),self.rev)
        (self.site/"index.html").write_text("bad")
        with self.assertRaises(ValueError): r.install(dest,self.archive())
        self.assertEqual(r.verify(dest)["revision"],self.rev)
    def test_wrong_revision(self):
        with self.assertRaises(ValueError): r.install(self.root/"installed",self.archive(),"b"*40)
    def test_extra_file(self):
        (self.site/"extra").write_text("unexpected")
        with self.assertRaises(ValueError): r.verify(self.site)
    def test_traversal(self):
        archive=self.root/"bad.zip"
        with zipfile.ZipFile(archive,"w") as z: z.writestr("prefix/../escape","bad")
        with self.assertRaises(ValueError): r.unpack(archive,self.root/"unpack")
    def test_existing_backup_protected(self):
        dest=self.root/"installed"
        r.install(dest,self.archive())
        (self.root/"installed.previous").mkdir()
        (self.site/"index.html").write_text("new")
        r.manifest(self.site,"b"*40)
        with self.assertRaises(ValueError): r.install(dest,self.archive())
        self.assertEqual(r.verify(dest)["revision"],self.rev)
