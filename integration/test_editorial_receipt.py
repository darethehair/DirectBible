from datetime import datetime, timezone
import hashlib
from io import BytesIO
import json
import unittest
import zipfile

import editorial_receipt as er

class ReceiptTests(unittest.TestCase):
    def setUp(self):
        self.now=datetime(2026,12,15,16,25,tzinfo=timezone.utc)
        self.ctx=dict(forced_cold=False,event='push',scope='full',ref='refs/heads/main',
                      repository_id=1,workflow_id=2,run_id=3,sha='a'*40,workflow_sha='a'*40,digest='b'*64)
        branch='dot/cold-proof'
        self.run=dict(id=4,run_attempt=1,status='completed',conclusion='success',event='push',
                      head_sha=self.ctx['sha'],head_branch=branch,path=er.WORKFLOW_PATH+'@'+branch,
                      workflow_id=2,repository={'id':1},head_repository={'id':1})
        self.job=dict(id=5,run_id=4,head_branch=branch,head_sha=self.ctx['sha'],name='stage',
                      status='completed',conclusion='success',started_at='2026-12-15T15:20:00Z',
                      completed_at='2026-12-15T15:55:00Z',steps=[
                          dict(name=n,status='completed',conclusion='success') for n in (er.COLD_STEP,er.UPLOAD_STEP)])
        self.artifact=dict(id=6,name=er.artifact_name(4,1),expired=False,created_at='2026-12-15T15:54:00Z',
                           expires_at='2026-12-16T15:54:00Z',workflow_run=dict(id=4,head_branch=branch,
                           head_sha=self.ctx['sha'],repository_id=1,head_repository_id=1))
        self.receipt=dict(schema=1,execution='cold-full',repository_id=1,workflow_id=2,
                          sha=self.ctx['sha'],workflow_sha=self.ctx['sha'],run_id=4,attempt=1,
                          job_key='stage',digest=self.ctx['digest'],widths=[1280,390])

    def envelope(self, *, ctx=None, run=None, job=None, artifact=None, receipt=None, attempt=1,
                 members=None, data=None, raw_archive=None):
        b=BytesIO()
        with zipfile.ZipFile(b,'w',zipfile.ZIP_DEFLATED) as z:
            for n, v in members or [('receipt.json', data or json.dumps(receipt or self.receipt))]:
                z.writestr(n,v)
        contents = raw_archive if raw_archive is not None else b.getvalue()
        metadata=dict(self.artifact,size_in_bytes=len(contents),
                      digest='sha256:'+hashlib.sha256(contents).hexdigest()) | (artifact or {})
        return er.check(self.ctx | (ctx or {}), self.run | (run or {}), self.job | (job or {}),
                        metadata, contents, attempt_from_endpoint=attempt, now=self.now)

    def test_exact_cold_evidence(self):
        self.assertTrue(self.envelope())
        self.assertTrue(self.envelope(run={'path':er.WORKFLOW_PATH}))

    def test_forced_fallbacks(self):
        for override in [
            dict(forced_cold=True),dict(event='workflow_dispatch'),dict(scope='study'),
            dict(ref='refs/heads/dot/other'),dict(workflow_sha='c'*40),dict(repository_id=True),
        ]:
            with self.subTest(override=override):
                self.assertFalse(self.envelope(ctx=override))

    def test_producer_provenance(self):
        for override in [
            dict(conclusion='cancelled'),dict(status='in_progress'),dict(id=3),dict(event='pull_request'),
            dict(head_sha='c'*40),dict(workflow_id=9),dict(head_repository={'id':9}),
            dict(path=er.WORKFLOW_PATH+'@unexpected'),dict(run_attempt=2),dict(head_branch='arbitrary'),
        ]:
            with self.subTest(override=override):
                self.assertFalse(self.envelope(run=override))
        self.assertFalse(self.envelope(attempt=2))
        self.assertFalse(self.envelope(attempt=True))
        self.assertFalse(self.envelope(job=dict(name='wrong')))
        self.assertFalse(self.envelope(job=dict(steps=[])))
        self.assertFalse(self.envelope(job=dict(steps=[*self.job['steps'],self.job['steps'][0]])))
        self.assertFalse(self.envelope(job=dict(steps=[self.job['steps'][0],self.job['steps'][1] | {'conclusion':'skipped'}])))

    def test_artifact_scope_and_archive_bounds(self):
        for override in [
            dict(expired=True),dict(name='forged'),dict(size_in_bytes=32769),dict(digest='sha256:'+'c'*64),
            dict(workflow_run=self.artifact['workflow_run']|dict(id=9)),
            dict(created_at='2026-12-15T15:19:00Z'),dict(expires_at='2026-12-15T16:22:00Z'),
            dict(created_at='malformed'),dict(created_at='2026-12-16T15:22:00Z'),
        ]:
            with self.subTest(override=override):
                self.assertFalse(self.envelope(artifact=override))
        self.assertFalse(self.envelope(members=[('../receipt.json','{}')]))
        self.assertFalse(self.envelope(members=[('receipt.json',json.dumps(self.receipt)),('extra','{}')]))
        self.assertFalse(self.envelope(data=' '*4100))
        self.assertFalse(self.envelope(raw_archive=b'not a zip'))
        self.assertFalse(self.envelope(data=json.dumps(self.receipt)[:-1]+',"schema":1}'))

    def test_receipt_shape(self):
        for override in [
            dict(schema=True),dict(extra='field'),dict(attempt=2),dict(digest='c'*64),
            dict(execution='restored'),dict(widths=[1280]),dict(widths=[390,1280]),dict(widths=[1280.0,390]),
            dict(sha='c'*40),dict(workflow_sha='c'*40),
        ]:
            with self.subTest(override=override):
                self.assertFalse(self.envelope(receipt=self.receipt | override))

if __name__=='__main__':
    unittest.main()
