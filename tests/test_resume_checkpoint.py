import importlib.util
from pathlib import Path
import json
import os
import tempfile
import unittest
ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("checkpoint",ROOT/"integration/resume-checkpoint.py")
ck=importlib.util.module_from_spec(spec);spec.loader.exec_module(ck)
class Checkpoints(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name);self.stage=self.root/"stage";self.stage.mkdir()
        self.a=self.stage/"a";self.a.write_bytes(b"test")
        (self.stage/"d").mkdir();(self.stage/"d"/"b").write_bytes(b"second")
        self.prov=self.root/"prov";self.prov.write_bytes(b"provenance")
        self.wf=self.root/"workflow";self.wf.write_bytes(b"workflow")
        self.receipt=self.root/"receipt.json"
        self.bind=ck.binding("a"*40,"123","1","owner/repo","full","false",".github/workflows/reuse-readers.yml")
        self.sha=ck.write_checkpoint(self.receipt,self.bind,self.stage,self.prov,self.wf)
    def verify(self,bind=None,sha=None):
        return ck.verify_checkpoint(self.receipt,sha if sha is not None else self.sha,
                bind if bind is not None else self.bind,self.stage,self.prov,self.wf)
    def test_exact(self): self.assertEqual(self.verify(),2)
    def test_changed_bytes(self):
        self.a.write_bytes(b"TEST")
        with self.assertRaisesRegex(ValueError,"differing"):self.verify()
    def test_missing(self):
        self.a.unlink()
        with self.assertRaisesRegex(ValueError,"missing"):self.verify()
    def test_extra(self):
        (self.stage/"extra").write_bytes(b"extra")
        with self.assertRaisesRegex(ValueError,"extra"):self.verify()
    def test_mode(self):
        self.a.chmod(0o700)
        with self.assertRaisesRegex(ValueError,"differing"):self.verify()
    def test_symlink(self):
        (self.stage/"link").symlink_to(self.a)
        with self.assertRaisesRegex(ValueError,"symlink"):self.verify()
    def test_workflow(self):
        self.wf.write_bytes(b"changed")
        with self.assertRaisesRegex(ValueError,"workflowSHA256"):self.verify()
    def test_provenance(self):
        self.prov.write_bytes(b"changed")
        with self.assertRaisesRegex(ValueError,"readerProvenanceSHA256"):self.verify()
    def test_digest(self):
        with self.assertRaisesRegex(ValueError,"digest mismatch"):self.verify(sha="b"*64)
    def test_missing_digest(self):
        with self.assertRaisesRegex(ValueError,"missing authenticated"):self.verify(sha="")
    def test_mutated_receipt(self):
        self.receipt.write_text(self.receipt.read_text()+" ")
        with self.assertRaisesRegex(ValueError,"digest mismatch"):self.verify()
    def test_run_or_source_or_scope(self):
        for key,x in [("run","124"),("source","b"*40),("repository","other/repo"),("mode","cold"),("visual","true"),("producerAttempt","2")]:
            with self.subTest(key=key),self.assertRaisesRegex(ValueError,"binding mismatch"):
                self.verify(bind={**self.bind,key:x})
    def test_attempt_cannot_produce_again(self):
        with self.assertRaisesRegex(ValueError,"first"):
            ck.binding("a"*40,"123","2","owner/repo","full","false",".github/workflows/reuse-readers.yml")
    def test_no_replace(self):
        with self.assertRaisesRegex(ValueError,"already exists"):
            ck.write_checkpoint(self.receipt,self.bind,self.stage,self.prov,self.wf)

class WorkflowAdmission(unittest.TestCase):
    def test_final_boundary_and_gates(self):
        workflow=(ROOT/".github/workflows/reuse-readers.yml").read_text()
        stage,final=workflow.split("\n  finalize:\n",1)
        self.assertIn("needs: stage",final)
        self.assertIn("if: needs.stage.result == 'success'",final)
        self.assertIn("artifact-ids: ${{ needs.stage.outputs.checkpoint_artifact }}",final)
        self.assertIn("merge-multiple: true",final)
        for command in ["integration/readers.test.mjs","integration/run-reader-phases-parallel.sh",
                        "integration/editorial-verification.py run","integration/epub-render.test.mjs",
                        "integration/streaming-replacement.test.mjs"]:
            self.assertIn(command,stage)
            self.assertNotIn(command,final)
        for mark in ["integration/resume-checkpoint.py verify","integration/offline/offline-browser.test.mjs",
                     "integration/release.py manifest","integration/release.py install",
                     "Package verified interface-only update"]:
            self.assertIn(mark,final)
        self.assertLess(final.index("integration/resume-checkpoint.py verify"),final.index("integration/offline/offline-browser.test.mjs"))
        self.assertLess(stage.index("integration/streaming-replacement.test.mjs"),stage.index("integration/resume-checkpoint.py write"))
        self.assertIn("No cold audit started.",stage)
        self.assertNotIn("editorial-verification.py",final)
    def test_same_run_owner_shell(self):
        import subprocess, textwrap
        text=(ROOT/".github/workflows/reuse-readers.yml").read_text().split("      - name: Require same-run owner-authorized checkpoint\n",1)[1]
        auth=textwrap.dedent(text.split("        run: |\n",1)[1].split("      - name:",1)[0])
        vars={"GITHUB_ACTOR":"owner","DB_OWNER":"owner","DB_TRIGGERING_ACTOR":"owner",
              "DB_SOURCE":"a"*40,"GITHUB_SHA":"a"*40,"DB_ATTEMPT":"1",
              "DB_ARTIFACT":"123","DB_DIGEST":"b"*64,"DB_MODE":"full","DB_VISUAL":"false",
              "DB_EXPECTED_SHA":"a"*40,"GITHUB_EVENT_NAME":"workflow_dispatch","GITHUB_REF":"refs/heads/release/full/"+"a"*40,
              "GITHUB_RUN_ATTEMPT":"1"}
        def run(changes):
            return subprocess.run(["bash","-c",auth],env={**os.environ,**vars,**changes},capture_output=True).returncode
        self.assertEqual(run({}),0)
        self.assertEqual(run({"GITHUB_RUN_ATTEMPT":"2"}),0)
        self.assertEqual(run({"GITHUB_EVENT_NAME":"push","DB_EXPECTED_SHA":""}),0)
        for changes in [{"DB_TRIGGERING_ACTOR":"other"},{"GITHUB_ACTOR":"other"},
            {"DB_SOURCE":"c"*40},{"DB_EXPECTED_SHA":"c"*40},{"DB_ATTEMPT":"2"},
            {"DB_ARTIFACT":""},{"DB_DIGEST":"bad"},{"GITHUB_RUN_ATTEMPT":"0"},
            {"DB_MODE":"anything"},{"DB_VISUAL":"maybe"},{"GITHUB_EVENT_NAME":"pull_request"},
            {"GITHUB_EVENT_NAME":"push","GITHUB_REF":"refs/heads/main"},
            {"GITHUB_EVENT_NAME":"push","DB_MODE":"cold"}]:
            with self.subTest(changes=changes): self.assertNotEqual(run(changes),0)

if __name__=="__main__":unittest.main()
