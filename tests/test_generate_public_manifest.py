import importlib.util
import json
import tempfile
import unittest
from copy import deepcopy
from hashlib import sha256
from pathlib import Path


def module(name):
    path = Path(__file__).resolve().parents[1] / "integration" / f"{name}.py"
    spec = importlib.util.spec_from_file_location(name, path)
    obj = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(obj)
    return obj


gen = module("generate-public-manifest")
gate = module("public-release-gate")


class ManifestTest(unittest.TestCase):
    def setUp(self):
        self.t = tempfile.TemporaryDirectory()
        self.addCleanup(self.t.cleanup)
        self.root = Path(self.t.name)
        self.data = b"release"
        (self.root / "index.html").write_bytes(self.data)
        rule = dict(source="first-party repo", license="project-owned", scope="reviewed shell",
                    attribution="DirectBible", evidence="review record", exclusions="external assets",
                    paths=["index.html"], remote_ids=["example"], uses=dict(bundle="approved", link="approved"))
        self.register = dict(schema=1, components=dict(shell=rule))
        self.plan = dict(schema=1, source_revision="abc12"*8, assembly_evidence="verified assembly",
                         files={"index.html": dict(source="source @ exact revision", components=["shell"],
                                                   sha256=sha256(self.data).hexdigest(), size=len(self.data))},
                         remote_uses={"example": dict(component="shell", modes=["link"], evidence="review")})

    def run_manifest(self):
        return gen.generate(self.root, self.register, self.plan)

    def test_gate_compatibility_deterministic(self):
        a = self.run_manifest()
        self.assertEqual(gate.verify(self.root, a), 1)
        self.assertEqual(json.dumps(a, sort_keys=True), json.dumps(self.run_manifest(), sort_keys=True))

    def test_unexpected_file(self):
        (self.root / "other").touch()
        with self.assertRaisesRegex(ValueError, "Unknown files"):
            self.run_manifest()

    def test_missing_file(self):
        (self.root / "index.html").unlink()
        with self.assertRaisesRegex(ValueError, "missing files"):
            self.run_manifest()

    def test_modified_file(self):
        (self.root / "index.html").write_bytes(b"changed")
        with self.assertRaisesRegex(ValueError, "differs"):
            self.run_manifest()

    def test_symlink(self):
        (self.root / "other").symlink_to("index.html")
        with self.assertRaisesRegex(ValueError, "Symlink"):
            self.run_manifest()

    def test_separate_display_and_export(self):
        for mode in ["embed", "export"]:
            with self.subTest(mode=mode):
                self.plan["remote_uses"]["example"]["modes"] = [mode]
                with self.assertRaisesRegex(ValueError, f"not approved for {mode}"):
                    self.run_manifest()

    def test_pending_mixed_file(self):
        p = deepcopy(self.register["components"]["shell"])
        p["uses"]["bundle"] = "pending"
        self.register["components"]["third-party"] = p
        self.plan["files"]["index.html"]["components"].append("third-party")
        with self.assertRaisesRegex(ValueError, "third-party is not approved"):
            self.run_manifest()

    def test_missing_required_remote(self):
        self.register["components"]["shell"]["required_remote_uses"] = {"example": ["link"]}
        self.plan["remote_uses"] = {}
        with self.assertRaisesRegex(ValueError, "missing required remote"):
            self.run_manifest()

    def test_unknown_remote(self):
        self.plan["remote_uses"]["example"]["component"] = "unknown"
        with self.assertRaisesRegex(ValueError, "unknown component"):
            self.run_manifest()

    def test_wrong_component_path(self):
        self.register["components"]["shell"]["paths"] = ["credits.html"]
        with self.assertRaisesRegex(ValueError, "outside"):
            self.run_manifest()

    def test_duplicate_register_key(self):
        with self.assertRaisesRegex(ValueError, "Duplicate JSON key"):
            json.loads('{"mode":"excluded","mode":"approved"}', object_pairs_hook=gen.unique_pairs)

    def test_missing_evidence(self):
        self.register["components"]["shell"]["evidence"] = ""
        with self.assertRaisesRegex(ValueError, "lacks evidence"):
            self.run_manifest()


if __name__ == "__main__":
    unittest.main()
