import hashlib
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import zipfile
import editorial_evidence as e

H='a'*64
class EvidenceTests(unittest.TestCase):
    def setUp(self):
        self.files={'nt/sw.js':H,'ot/sw.js':H,'nt/app.js':H,'ot/reader.mjs':H,
                    'test/editorial-browser.py':e.BLOCKED_BROWSER,'test/editorial-verification.py':H,
                    'chromium':H,'ot/corpus/verses.json.gz':H}
        self.env={k:"fixture" for k in e.ENV_KEYS}
        self.digest=e.projection(self.files,self.env)
    def test_only_blocked_workers_ignore(self):
        for path in e.SW_FILES:
            self.assertEqual(self.digest,e.projection(dict(self.files,**{path:'b'*64}),self.env))
    def test_reader_data_browser_change(self):
        for path in ['ot/reader.mjs','nt/app.js','ot/corpus/verses.json.gz','chromium','test/editorial-verification.py','test/editorial-browser.py']:
            self.assertNotEqual(self.digest,e.projection(dict(self.files,**{path:'b'*64}),self.env))
    def test_new_browser_retains_workers(self):
        files=dict(self.files,**{'test/editorial-browser.py':'b'*64})
        self.assertNotEqual(e.projection(files,self.env),e.projection(dict(files,**{'ot/sw.js':'c'*64}),self.env))
    def test_environment_change(self):
        for key in self.env:
            self.assertNotEqual(self.digest,e.projection(self.files,dict(self.env,**{key:'changed'})))
    def test_inventory_change_and_missing(self):
        self.assertNotEqual(self.digest,e.projection(dict(self.files,**{'nt/new.js':H}),self.env))
        for key in ('ot/sw.js','test/editorial-browser.py'):
            f=dict(self.files);del f[key]
            with self.assertRaises(ValueError):e.projection(f,self.env)
    def test_legacy_success_and_failed(self):
        with patch.object(e,'verified_job',return_value={'id':e.BASELINE['job']}):
            self.assertEqual(e.lookup(None,e.BASELINE['digest'],10),e.BASELINE['run'])
        class API:
            def list(self,*args,**kwargs):return []
        with patch.object(e,'verified_job',return_value=None):
            self.assertIsNone(e.lookup(API(),e.BASELINE['digest'],10))
    def test_artifact_authentication(self):
        rid,attempt,sha,branch=99,1,'b'*40,'study/test'
        value=e.receipt(self.digest,rid,attempt,sha,branch)
        def archive(value):
            buf=io.BytesIO()
            with zipfile.ZipFile(buf,'w') as z:z.writestr('native-editorial.json',json.dumps(value))
            return buf.getvalue()
        raw=archive(value)
        a=dict(id=77,name=e.PREFIX+self.digest,expired=False,size_in_bytes=len(raw),
               digest='sha256:'+hashlib.sha256(raw).hexdigest(),created_at='2026-12-17T16:00:00Z',
               workflow_run=dict(id=rid,head_sha=sha,head_branch=branch,repository_id=e.REPOSITORY_ID,head_repository_id=e.REPOSITORY_ID))
        class API:
            def archive(self,_):return raw
        job=dict(started_at='2026-12-17T15:59:00Z',completed_at='2026-12-17T16:01:00Z')
        with patch.object(e,'verified_job',return_value=job):
            self.assertTrue(e.candidate(API(),a,self.digest,10))
            self.assertFalse(e.candidate(API(),dict(a,expired=True),self.digest,10))
            self.assertFalse(e.candidate(API(),a,self.digest,rid))
            with self.assertRaises(ValueError):e.candidate(API(),dict(a,digest='sha256:'+H),self.digest,10)
            raw=archive(dict(value,widths=[1280]))
            self.assertFalse(e.candidate(API(),dict(a,digest='sha256:'+hashlib.sha256(raw).hexdigest()),self.digest,10))
        with patch.object(e,'verified_job',return_value=None):
            raw=archive(value)
            self.assertFalse(e.candidate(API(),dict(a,digest='sha256:'+hashlib.sha256(raw).hexdigest()),self.digest,10))
    def test_job_fails_closed(self):
        job=dict(id=1,run_id=2,head_sha='b'*40,head_branch='study/test',name='stage',status='completed',conclusion='success',
                 steps=[dict(name=n,status='completed',conclusion='success') for n in (e.COLD,e.SAVE,e.RECORD,e.UPLOAD)])
        self.assertTrue(e.job_ok(job,2,'b'*40,'study/test',True))
        for name in (e.COLD,e.SAVE,e.RECORD,e.UPLOAD):
            changed=dict(job,steps=[dict(s,conclusion='skipped') if s['name']==name else s for s in job['steps']])
            self.assertFalse(e.job_ok(changed,2,'b'*40,'study/test',True))
    def test_archive_invalid(self):
        with self.assertRaises(ValueError):e.read_receipt(b'bad','sha256:'+H)

if __name__=='__main__':unittest.main()
