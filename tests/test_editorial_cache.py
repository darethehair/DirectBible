import importlib.util
import os
from pathlib import Path
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("editorial_verification", Path(__file__).resolve().parents[1] / "integration/editorial-verification.py")
audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)

class RunnerIdentityTests(unittest.TestCase):
    def test_disposable_runner_names_do_not_change_identity(self):
        env = dict(GITHUB_ACTIONS="true", RUNNER_ENVIRONMENT="github-hosted", ImageOS="ubuntu24", ImageVersion="20261201.1", RUNNER_OS="Linux", RUNNER_ARCH="X64")
        with patch.dict(os.environ, dict(env, RUNNER_NAME="worker-one"), clear=True):
            first = audit.runner_identity()
        with patch.dict(os.environ, dict(env, RUNNER_NAME="worker-two"), clear=True):
            self.assertEqual(first, audit.runner_identity())
        for key, value in [("ImageVersion", "20261202.1"), ("ImageOS", "ubuntu26"), ("RUNNER_ARCH", "ARM64")]:
            with patch.dict(os.environ, dict(env, **{key: value}), clear=True):
                self.assertNotEqual(first, audit.runner_identity())

    def test_unknown_and_self_hosted_machines_remain_distinct(self):
        for environment in ("self-hosted", "github-hosted", ""):
            with patch.dict(os.environ, dict(GITHUB_ACTIONS="true", RUNNER_ENVIRONMENT=environment, RUNNER_NAME="one"), clear=True):
                first = audit.runner_identity()
            with patch.dict(os.environ, dict(GITHUB_ACTIONS="true", RUNNER_ENVIRONMENT=environment, RUNNER_NAME="two"), clear=True):
                self.assertNotEqual(first, audit.runner_identity())

    def test_marker_rejects_partial_wrong_and_missing_evidence(self):
        import tempfile
        import json
        with tempfile.TemporaryDirectory() as folder:
            marker = Path(folder) / "pass.json"
            digest = "a" * 64
            self.assertFalse(audit.check(marker, digest))
            for record in (dict(schema=1, digest=digest, passed_widths=[1280]), audit.expected("b"*64)):
                marker.write_text(json.dumps(record))
                self.assertFalse(audit.check(marker, digest))
            marker.write_text(json.dumps(audit.expected(digest)))
            self.assertTrue(audit.check(marker, digest))
