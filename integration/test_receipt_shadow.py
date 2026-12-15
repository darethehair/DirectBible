import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import receipt_shadow as rs
import receipt_transport as rt

class TestShadow(unittest.TestCase):
    def setUp(self):
        self.env=dict(GITHUB_REPOSITORY=rt.REPO,GITHUB_REPOSITORY_ID=str(rt.REPOSITORY_ID),
                      GITHUB_RUN_ID='4',GITHUB_RUN_ATTEMPT='2',GITHUB_JOB='stage',
                      GITHUB_SHA='a'*40,GITHUB_WORKFLOW_SHA='a'*40,
                      GITHUB_EVENT_NAME='push',GITHUB_REF='refs/heads/dot/cold-proof')
        self.legacy='c'*64

    def test_emit_only_exact_cold_marker_and_qualified_branch(self):
        with tempfile.TemporaryDirectory() as path, patch.dict(os.environ,self.env,clear=True):
            root=Path(path)
            marker=root/'pass.json'
            marker.write_text(json.dumps(dict(schema=1,digest=self.legacy,passed_widths=[1280,390])))
            ctx=rs.context('b'*64,'full','false')
            for update in (dict(scope='study'),dict(event='workflow_dispatch'),dict(forced_cold=True),
                           dict(ref='refs/heads/main'),dict(workflow_sha='e'*40),dict(digest='not-a-hash')):
                with self.subTest(update=update):
                    self.assertFalse(rs.emit(ctx | update,marker,self.legacy,root/'no'/'receipt.json'))
            self.assertFalse(rs.emit(ctx,marker,'d'*64,root/'wrong'/'receipt.json'))
            out=root/'yes'/'receipt.json'
            self.assertTrue(rs.emit(ctx,marker,self.legacy,out))
            self.assertEqual(json.loads(out.read_text())['attempt'],2)
            self.assertEqual(json.loads(out.read_text())['execution'],'cold-full')
            with self.assertRaises(FileExistsError):
                rs.emit(ctx,marker,self.legacy,out)

    def test_context_rejects_foreign_repo(self):
        with patch.dict(os.environ,self.env | {'GITHUB_REPOSITORY_ID':'3'},clear=True):
            with self.assertRaises(ValueError):
                rs.context('b'*64,'full','false')

if __name__=='__main__':
    unittest.main()
