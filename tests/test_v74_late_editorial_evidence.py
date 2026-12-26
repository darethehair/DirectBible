"""Regression for the one owner-approved late-failure editorial receipt.
API responses are fixtures; the receipt is the exact published ZIP bytes."""
import base64
import copy
import unittest
from pathlib import Path
import sys
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'integration'))
import editorial_evidence as evidence
P=evidence.V74_LATE_FAILURE
ARCHIVE=base64.b64decode('UEsDBBQACAAIAAgBml0AAAAAAAAAAAAAAAAVAAAAbmF0aXZlLWVkaXRvcmlhbC5qc29ulY9dasQwDISvYvycsrZj+SdXWUpRZLkJzcZL7LAtpXcvZnuBvomZ4dPMt8TW+HZvchJ6EHI+cKdFTkIevDFWvuRz2y7KYrLGac6ZdVLJWY/KkQFPds4RYtJIo5rlIGRa37l2ntTEmUbNBCkFFWHOmSIHBTrj6NnPANZk9MFQJAyJncPIPUgISmOn8SfT2daydyCVLb30Qt05+F7q2srx9bamXt9Ga6NRMHbz3J8q6OAAoo/BDUJWWviGf1vr0i/5n22PNbWlyklctQlqEGNUr10ux0feyuP50oL2ejQQf34BUEsHCIGrQcXhAAAAXgEAAFBLAQItAxQACAAIAAgBml2Bq0HF4QAAAF4BAAAVAAAAAAAAAAAAIACkgQAAAABuYXRpdmUtZWRpdG9yaWFsLmpzb25QSwUGAAAAAAEAAQBDAAAAJAEAAAAA')
STEPS=[[1,"Set up job","success"],[2,"Require owner authorization for this exact full run","success"],[3,"Check hosted runner resources","success"],[4,"Run actions/checkout@v4","success"],[5,"Admit exact push candidate and verify workflow provenance","skipped"],[6,"Select authorized full verification tier","success"],[7,"Run existing general verification","success"],[8,"Verify and stage permanent DirectBible reader inputs","success"],[9,"Verify existing reader assets and record provenance","success"],[10,"Stage shared navigation shell","success"],[11,"Audit Scripture Connections against native data","success"],[12,"Run actions/upload-artifact@v4","success"],[13,"Audit preservation of the divine name","success"],[14,"Run actions/upload-artifact@v4","success"],[15,"Apply approved DirectBible editorial corrections","success"],[16,"Run actions/upload-artifact@v4","success"],[17,"Apply DirectBible manuscript presentation adapter","success"],[18,"Check inline JavaScript syntax","success"],[19,"Allocate temporary EPUB test directory","success"],[20,"Test native readers","success"],[21,"Prepare exact editorial browser audit fingerprint","success"],[22,"Run actions/upload-artifact@v4","success"],[23,"Restore previously passed identical editorial audit","success"],[24,"Verify native editorial links on desktop and mobile","success"],[25,"Save successful exact editorial audit","success"],[26,"Record reusable native editorial evidence","success"],[27,"Upload reusable native editorial evidence","success"],[28,"Clean temporary editorial browser environment","success"],[29,"Set up Java for EPUBCheck","success"],[30,"Validate actual EPUB downloads with W3C EPUBCheck","success"],[31,"Run actions/upload-artifact@v4","success"],[32,"Run actions/upload-artifact@v4","success"],[33,"Render EPUBs in an independent reading engine","success"],[34,"Run actions/upload-artifact@v4","success"],[35,"Clean temporary EPUB validation files","success"],[36,"Compress verified NT deployment and retest browser","success"],[37,"Install source-pinned streaming phonemizer and credits","success"],[38,"Verify actual streaming narration in browser","success"],[39,"Stage explicit unified offline adapter and run offline browser checks","failure"],[40,"Prepare complete verified release","skipped"],[41,"Inventory private public-release candidate","skipped"],[42,"Run actions/upload-artifact@v4","skipped"],[43,"Package verified interface-only update","skipped"],[44,"Run actions/upload-artifact@v4","skipped"],[45,"Run actions/upload-artifact@v4","success"],[46,"Run actions/upload-artifact@v4","skipped"],[47,"Package verified private preview","skipped"],[48,"Run actions/upload-artifact@v4","skipped"],[95,"Post Set up Java for EPUBCheck","success"],[96,"Post Run actions/checkout@v4","success"],[97,"Complete job","success"]]
class API:
    def __init__(self):
        self.run=dict(id=P['run'],run_attempt=1,head_sha=P['sha'],head_branch=P['branch'],
          workflow_id=evidence.WORKFLOW_ID,repository={'id':evidence.REPOSITORY_ID},
          head_repository={'id':evidence.REPOSITORY_ID},event='workflow_dispatch',
          path=evidence.proof.WORKFLOW_PATH,actor={'login':'darethehair'},
          triggering_actor={'login':'darethehair'},status='completed',conclusion='failure')
        self.job=dict(id=P['job'],run_id=P['run'],head_sha=P['sha'],head_branch=P['branch'],
          name=evidence.proof.JOB_KEY,status='completed',conclusion='failure',
          started_at='2026-12-25T23:40:14Z',completed_at='2026-12-26T00:12:43Z',
          steps=[dict(number=n,name=name,status='completed',conclusion=c) for n,name,c in STEPS])
        self.artifact=dict(id=P['artifact'],name=evidence.PREFIX+P['digest'],digest=P['checksum'],
          expired=False,size_in_bytes=len(ARCHIVE),created_at='2026-12-26T00:08:18Z',
          workflow_run=dict(id=P['run'],head_sha=P['sha'],head_branch=P['branch'],
          repository_id=evidence.REPOSITORY_ID,head_repository_id=evidence.REPOSITORY_ID))
        self.data=ARCHIVE
    def list(self,path,key,**kw):
        assert key in ('jobs','artifacts')
        return [self.job] if key=='jobs' else [self.artifact]
    def archive(self,id):
        return self.data
    def get(self,path):
        return self.run
class V74LateFailureReceipt(unittest.TestCase):
    def lookup(self,a,digest=P['digest'],current=999999):
        with patch.object(evidence,'get',lambda api,path:api.get(path)):
            return evidence.lookup(a,digest,current)
    def test_exact_original_receipt_is_reusable(self):
        a=API()
        self.assertEqual(evidence.read_receipt(a.data,a.artifact['digest']),
            evidence.receipt(P['digest'],P['run'],1,P['sha'],P['branch']))
        self.assertFalse(evidence.run_ok(a.run,P['run'],P['sha'],P['branch'],1))
        self.assertFalse(evidence.job_ok(a.job,P['run'],P['sha'],P['branch'],True))
        self.assertEqual(self.lookup(a),P['run'])
    def test_reject_mismatches(self):
        mutations=[
          ('wrong actor',lambda a:a.run['actor'].update(login='other')),
          ('wrong triggering actor',lambda a:a.run['triggering_actor'].update(login='other')),
          ('different run',lambda a:a.run.update(id=P['run']+1)),
          ('wrong attempt',lambda a:a.run.update(run_attempt=2)),
          ('wrong sha',lambda a:a.run.update(head_sha='a'*40)),
          ('wrong repository',lambda a:a.run['repository'].update(id=1)),
          ('wrong workflow',lambda a:a.run.update(workflow_id=1)),
          ('wrong path',lambda a:a.run.update(path='arbitrary')),
          ('unfinished run',lambda a:a.run.update(status='in_progress')),
          ('cancelled run',lambda a:a.run.update(conclusion='cancelled')),
          ('wrong event',lambda a:a.run.update(event='push')),
          ('wrong job',lambda a:a.job.update(id=1)),
          ('wrong artifact',lambda a:a.artifact.update(id=1)),
          ('tampered archive',lambda a:setattr(a,'data',a.data+b'x')),
          ('expired artifact',lambda a:a.artifact.update(expired=True)),
          ('artifact outside job',lambda a:a.artifact.update(created_at='2026-12-26T01:00:00Z')),
          ('changed cache-restore result',lambda a:a.job['steps'][22].update(conclusion='skipped')),
          ('missing gate',lambda a:a.job['steps'].pop(23)),
          ('cold gate failure',lambda a:a.job['steps'][23].update(conclusion='failure')),
          ('cold gate skipped',lambda a:a.job['steps'][23].update(conclusion='skipped')),
          ('receipt upload failure',lambda a:a.job['steps'][26].update(conclusion='failure')),
          ('other failure',lambda a:a.job['steps'][37].update(conclusion='failure')),
          ('late failure wrong identity',lambda a:a.job['steps'][38].update(name='Different check')),
          ('late failure not sole',lambda a:a.job['steps'][39].update(conclusion='failure')),
          ('unexpected release preparation',lambda a:a.job['steps'][39].update(conclusion='success')),
          ('duplicate step',lambda a:a.job['steps'].append(copy.deepcopy(a.job['steps'][23]))),
        ]
        for name,change in mutations:
            with self.subTest(name=name):
                a=API();change(a);self.assertIsNone(self.lookup(a))
        self.assertIsNone(self.lookup(API(),digest='f'*64))
        self.assertIsNone(self.lookup(API(),current=P['run']))
if __name__=='__main__':
    unittest.main()

