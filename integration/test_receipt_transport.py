from datetime import datetime, timezone
from email.message import Message
from hashlib import sha256
from io import BytesIO
import json
from urllib.error import HTTPError
import unittest
import zipfile

import editorial_receipt as er
import receipt_transport as rt

class Response(BytesIO):
    def __init__(self, data, headers=None, status=200):
        self.headers = headers or {}
        self.status = status
        super().__init__(data)

class Fake:
    no_store = False
    def __init__(self, responses):
        self.calls = []
        self.responses = list(responses)

    def open(self, request, timeout):
        self.calls.append(request)
        if not self.responses:
            raise AssertionError('Unexpected network call')
        result = self.responses.pop(0)
        if isinstance(result, Exception):
            raise result
        return result

def response(key, rows, *, headers=None, count=None):
    return Response(json.dumps({key:rows,'total_count':len(rows) if count is None else count}).encode(),headers)

def redirect(url):
    h = Message()
    h['Location'] = url
    return HTTPError(rt.API,302,'redirect',h,BytesIO())

class TestTransport(unittest.TestCase):
    def setUp(self):
        self.now=datetime(2026,12,15,17,6,tzinfo=timezone.utc)
        self.ctx=dict(repository_id=rt.REPOSITORY_ID,workflow_id=rt.WORKFLOW_ID,run_id=3,
                      forced_cold=False,event='push',ref='refs/heads/main',scope='full',
                      sha='a'*40,workflow_sha='a'*40,digest='b'*64)
        repo_id=rt.REPOSITORY_ID
        self.run=dict(id=4,run_attempt=2,status='completed',conclusion='success',event='push',
                      head_sha=self.ctx['sha'],head_branch='dot/cold-proof',path=er.WORKFLOW_PATH+'@dot/cold-proof',
                      workflow_id=rt.WORKFLOW_ID,repository={'id':repo_id},head_repository={'id':repo_id})
        self.job=dict(id=5,run_id=4,head_branch='dot/cold-proof',head_sha=self.ctx['sha'],name='stage',
                      status='completed',conclusion='success',started_at='2026-12-15T15:20:00Z',
                      completed_at='2026-12-15T15:55:00Z',steps=[
                          dict(name=n,status='completed',conclusion='success') for n in (er.COLD_STEP,er.UPLOAD_STEP)])
        receipt=dict(schema=1,execution='cold-full',repository_id=repo_id,workflow_id=rt.WORKFLOW_ID,
                     sha=self.ctx['sha'],workflow_sha=self.ctx['sha'],run_id=4,attempt=2,
                     job_key='stage',digest=self.ctx['digest'],widths=[1280,390])
        b=BytesIO()
        with zipfile.ZipFile(b,'w',zipfile.ZIP_DEFLATED) as z:
            z.writestr('receipt.json',json.dumps(receipt))
        self.archive=b.getvalue()
        self.artifact=dict(id=6,name=er.artifact_name(4,2),expired=False,created_at='2026-12-15T15:54:00Z',
                           expires_at='2026-12-16T15:54:00Z',workflow_run=dict(id=4,head_branch='dot/cold-proof',
                           head_sha=self.ctx['sha'],repository_id=repo_id,head_repository_id=repo_id),
                           size_in_bytes=len(self.archive),digest='sha256:'+sha256(self.archive).hexdigest())

    def answers(self):
        return [response('workflow_runs',[self.run]),response('jobs',[self.job]),
                response('artifacts',[self.artifact]),redirect('https://private-results.blob.core.windows.net/x?t=mock'),
                Response(self.archive)]

    def run_fake(self, responses, expected_ctx=None):
        fake=Fake(responses)
        outcome=rt.Actions('test-token',opener=fake).find(expected_ctx or self.ctx,self.now)
        return outcome,fake.calls

    def test_match_calls_exact_attempt_and_no_token_at_storage(self):
        actual,calls=self.run_fake(self.answers())
        self.assertEqual(actual,dict(run_id=4,attempt=2,job_id=5,artifact_id=6))
        self.assertEqual(len(calls),5)
        self.assertIn('head_sha='+self.ctx['sha'],calls[0].full_url)
        self.assertIn('/runs/4/attempts/2/jobs?',calls[1].full_url)
        self.assertIn('/runs/4/artifacts?name=directbible-cold-editorial-v1-4-2',calls[2].full_url)
        self.assertTrue(calls[3].full_url.endswith('/artifacts/6/zip'))
        self.assertTrue(all(c.get_header('Authorization')=='Bearer test-token' for c in calls[:4]))
        self.assertIsNone(calls[-1].get_header('Authorization'))
        self.assertIsNone(calls[-1].get_header('X-github-api-version'))

    def test_bearer_header_accepts_opaque_and_stateless_forms(self):
        for token in ('test-token','ghs_123_'+('x'*550)+'.payload.signature'):
            with self.subTest():
                fake=Fake([response('workflow_runs',[])])
                self.assertIsNone(rt.Actions(token,fake).find(self.ctx,self.now))
                self.assertEqual(fake.calls[0].get_header('Authorization'),'Bearer '+token)

    def test_invalid_bearer_header_rejected_before_network(self):
        for token in ('', 't\nok', 'bad value', 'bad\r\nvalue', 'caf\N{LATIN SMALL LETTER E WITH ACUTE}', 'x'*4097):
            with self.subTest():
                fake=Fake([])
                with self.assertRaises(ValueError):
                    rt.Actions(token,fake)
                self.assertEqual(fake.calls,[])

    def test_no_calls_for_unqualified_consumer(self):
        for patch in [dict(event='workflow_dispatch'),dict(forced_cold=True),dict(scope='study'),
                      dict(ref='refs/heads/dot/foo'),dict(repository_id=18)]:
            with self.subTest(patch=patch):
                self.assertEqual(self.run_fake([],self.ctx | patch),(None,[]))

    def test_missing_incomplete_or_ambiguous_producer(self):
        for first in [response('workflow_runs',[]),
                      response('workflow_runs',[self.run],count=2),
                      response('workflow_runs',[self.run],headers={'Link':'next'}),
                      response('workflow_runs',[self.run,self.run | {'id':9}]),
                      Response(b'{"workflow_runs":[],"total_count":0,"total_count":1}'),
                      Response(b'{}',headers={'Content-Length':'999999'}),
                      Response(b'{}',headers={'Content-Encoding':'gzip'}),
                      HTTPError(rt.API,403,'limit',{},BytesIO())]:
            with self.subTest(response=type(first)):
                out,calls=self.run_fake([first])
                self.assertIsNone(out)
                self.assertEqual(len(calls),1)

    def test_foreign_redirect_is_not_followed(self):
        targets=['http://private-results.blob.core.windows.net/x?t=1',
                 'https://private-results.blob.core.windows.net.evil.example/x?t=1',
                 'https://user@private-results.blob.core.windows.net/x?t=1',
                 'https://private-results.blob.core.windows.net:8080/x?t=1','//example.org/x?t=1']
        for target in targets:
            with self.subTest(target=target):
                out,calls=self.run_fake(self.answers()[:3]+[redirect(target)])
                self.assertIsNone(out)
                self.assertEqual(len(calls),4)

    def test_bad_artifact_or_attempt_cannot_authorize(self):
        arr=self.answers();arr[-1]=Response(self.archive+b'x')
        self.assertIsNone(self.run_fake(arr)[0])
        arr=self.answers();arr[2]=response('artifacts',[self.artifact | {'name':er.artifact_name(4,1)}])
        self.assertIsNone(self.run_fake(arr[:3])[0])
        arr=self.answers();arr[1]=response('jobs',[self.job | {'run_id':8}])
        self.assertIsNone(self.run_fake(arr)[0])

if __name__ == '__main__':
    unittest.main()
