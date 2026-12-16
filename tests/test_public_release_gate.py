import copy
import hashlib
import importlib.util
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location("public_gate", Path(__file__).resolve().parents[1] / "integration/public-release-gate.py")
gate = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gate)

class PublicReleaseGateTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.file = self.root / "index.html"
        self.file.write_bytes(b"hello")
        self.manifest = {"schema": 1, "approved": True, "files": {"index.html": {
            "component": "app", "source": "fixture", "rights": "MIT",
            "status": "approved", "sha256": hashlib.sha256(b"hello").hexdigest(), "size": 5}}}

    def reject(self):
        with self.assertRaises(ValueError):
            gate.verify(self.root, self.manifest)

    def test_valid(self):
        self.assertEqual(gate.verify(self.root, self.manifest), 1)

    def test_unapproved(self):
        self.manifest["approved"] = False
        self.reject()

    def test_missing_rights(self):
        self.manifest["files"]["index.html"]["rights"] = ""
        self.reject()

    def test_changed(self):
        self.file.write_bytes(b"HELLO")
        self.reject()

    def test_extra(self):
        (self.root / "extra").touch()
        self.reject()

    def test_missing(self):
        self.file.unlink()
        self.reject()

    def test_symlink(self):
        (self.root / "link").symlink_to(self.file)
        self.reject()

if __name__ == "__main__":
    unittest.main()
