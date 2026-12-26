"""Exact native-editorial evidence across branches, independent of SW-only changes.

A prior cold result can satisfy only the native editorial browser gate; all
reader, offline, structural, publishing and release checks still run. No
synthetic legacy marker is written. Unknown inputs or unavailable proof: cold.
"""
import hashlib
import hmac
import json
import os
from pathlib import Path
import re
import sys
from io import BytesIO
import zipfile

import editorial_receipt as proof
from receipt_transport import Actions, bounded, REPO, REPOSITORY_ID, WORKFLOW_ID, MAX_JSON

HEX = re.compile(r'[0-9a-f]{64}')
SHA = re.compile(r'[0-9a-f]{40}')
# This exact reviewed browser source creates its only page with
# service_workers='block'. It never requests either service worker script.
BLOCKED_BROWSER = 'd77a5b9762cc763cdff02a18a62d0cff51064c07c9c3bd1ac1db6ceb5dfafa4b'
SW_FILES = {'nt/sw.js', 'ot/sw.js'}
ENV_KEYS = {'python', 'platform', 'playwright', 'greenlet', 'pyee'}
PREFIX = 'directbible-native-editorial-v1-'
COLD = 'Verify native editorial links on desktop and mobile'
SAVE = 'Save successful exact editorial audit'
RECORD = 'Record reusable native editorial evidence'
UPLOAD = 'Upload reusable native editorial evidence'
# Manually reviewed, durable evidence from the actual successful v0.3.6 cold
# run. Both full inventories (v0.3.5 and v0.3.6) differ ONLY in ot/sw.js;
# their projected digests are identical. The artifact checksum, run, exact
# commit and job are pinned here; no marker from an unexecuted audit is made.
BASELINE = {
    'digest': '8818e8a63c922b4acf4de9ee7ef89d52a8db3dfe3a71aa611eb3461bb0077160',
    'run': 50160365152, 'attempt': 1, 'job': 154681337951,
    'sha': '11f77d27cd180d603e945bccecf43e6dbd58d4ee',
    'branch': 'release/combined-v0.3.6', 'artifact': 17165532827,
    'artifact_sha256': 'c50900945b8913d7eddff7b032a0dc700826a36197e2198b8035ccf31c0d08f5',
    'manifest_sha256': 'b62e2aab3f918d62f80f8303cc009fe35d9740631b68925cedfea38d3b549842',
    'legacy_digest': 'c6368577a60c69b0a7e378b563d8b05697e8cd3aa960f5b5f601b69b746b1c52',
    'widths': [1280,390],
}

def projection(files, environment):
    if (type(files) is not dict or not files or
        any(type(k) is not str or not k or type(v) is not str or not HEX.fullmatch(v)
            for k,v in files.items()) or
        not {'test/editorial-browser.py','test/editorial-verification.py','chromium'} <= files.keys() or
        not SW_FILES <= files.keys() or
        type(environment) is not dict or set(environment) != ENV_KEYS or
        any(type(v) is not str or not v for v in environment.values())):
        raise ValueError('invalid editorial fingerprint inventory')
    selected = dict(files)
    if selected['test/editorial-browser.py'] == BLOCKED_BROWSER:
        for path in SW_FILES:
            del selected[path]
    value = {'schema':1, 'files':selected, 'environment':environment}
    return hashlib.sha256(json.dumps(value,sort_keys=True,separators=(',',':'),
                                    ensure_ascii=True).encode()).hexdigest()

def load_projection(manifest, env_log):
    files=json.loads(Path(manifest).read_text(),object_pairs_hook=proof.duplicate_free)
    prefix='Editorial fingerprint environment: '
    rows=[line[len(prefix):] for line in Path(env_log).read_text().splitlines()
          if line.startswith(prefix)]
    if len(rows)!=1:
        raise ValueError('missing or ambiguous environment')
    return projection(files,json.loads(rows[0],object_pairs_hook=proof.duplicate_free))

def get(api,path):
    with api.request(path) as response:
        if response.status != 200:
            raise ValueError('invalid API status')
        return json.loads(bounded(response,MAX_JSON),object_pairs_hook=proof.duplicate_free)

def step_ok(job,name):
    rows=[s for s in job.get('steps',[]) if s.get('name')==name]
    return len(rows)==1 and rows[0].get('status')=='completed' and rows[0].get('conclusion')=='success'

def run_ok(run, run_id, sha, branch, attempt):
    return (proof.positive(run_id) and proof.positive(attempt)
        and type(sha) is str and SHA.fullmatch(sha) is not None
        and type(branch) is str and re.fullmatch(r'(?:main|(?:study|release|dot|feature|integration-fast)/[a-zA-Z0-9._/-]+)',branch) is not None
        and run.get('id')==run_id and run.get('run_attempt')==attempt
        and run.get('head_sha')==sha and run.get('head_branch')==branch
        and run.get('workflow_id')==WORKFLOW_ID
        and run.get('repository',{}).get('id')==REPOSITORY_ID
        and run.get('head_repository',{}).get('id')==REPOSITORY_ID
        and run.get('event') in ('push','workflow_dispatch')
        and run.get('path') in (proof.WORKFLOW_PATH,proof.WORKFLOW_PATH+'@'+branch)
        and run.get('status')=='completed' and run.get('conclusion')=='success')

def job_ok(job,run_id,sha,branch,new):
    return (proof.positive(job.get('id')) and job.get('run_id')==run_id
        and job.get('head_sha')==sha and job.get('head_branch')==branch
        and job.get('name')==proof.JOB_KEY and job.get('status')=='completed'
        and job.get('conclusion')=='success'
        and all(step_ok(job,n) for n in ((COLD,SAVE,RECORD,UPLOAD) if new else (COLD,SAVE))))

def verified_job(api,run_id,sha,branch,attempt,new):
    run=get(api,f'/actions/runs/{run_id}')
    if not run_ok(run,run_id,sha,branch,attempt):
        return None
    jobs=api.list(f'/actions/runs/{run_id}/attempts/{attempt}/jobs','jobs')
    matches=[j for j in jobs if job_ok(j,run_id,sha,branch,new)]
    return matches[0] if len(matches)==1 else None

# Owner-authorized exact v0.3.69 recovery (2026-12-25). The cold audit
# completed and was saved before the unrelated final offline dialog test
# failed. This is NOT an admission of a failed release, a new cold marker,
# or a general allowance for unsuccessful producer jobs. The new candidate
# must independently match the native input digest and rerun all other gates.
V69_LATE_FAILURE = {
    'run': 51792552741, 'attempt': 1, 'job': 160117107567,
    'sha': '1660a31cd1fd626b3fedb17cb9d51d7ee77257c3',
    'branch': 'release/full/1660a31cd1fd626b3fedb17cb9d51d7ee77257c3',
    'digest': '3dbbd8da173c13e259c7c59f7cb017dfe180dc873a72bc925f821e2c164ffd3b',
    'artifact': 17852842290,
    'checksum': 'sha256:83334e06ff2b3d871a5d74818478dbe6aed6307ef61de04bee73e047cab91ded',
}

# Owner-approved v0.3.74 cold result. Only offline normalization failed.
# Independently require the exact receipt, first owner dispatch, all 38
# preceding steps, and sole step 39 failure; no general failed-run reuse.
V74_LATE_FAILURE = {
    'run': 51865597986, 'attempt': 1, 'job': 160350490192,
    'sha': '04ad4261effe1d0d647a06c257c4bf959d1ac30b',
    'branch': 'release/full/04ad4261effe1d0d647a06c257c4bf959d1ac30b',
    'digest': '1cefc31ec5dd8095bffc9e8051fa37e7b5542fa782c9ca8de66a9e095bca501a',
    'artifact': 17881260621,
    'checksum': 'sha256:43cbc7b671704728776a56962de8bf78f87c03751dd5fed0aa81e869ba735221',
}

# Exact v0.3.76 producer, first owner-dispatched cold run. Native editorial
# tests, EPUB and streaming passed; only offline normalization failed because
# eight reviewed NT chapter pins were stale. This exception is restricted to
# the authenticated immutable receipt; no release gate is bypassed.
V76_LATE_FAILURE = {
    'run': 51953355668, 'attempt': 1, 'job': 160629982510,
    'sha': '7ea6e666fcc599c8a47823c98fd80d2c63a274fa',
    'branch': 'release/full/7ea6e666fcc599c8a47823c98fd80d2c63a274fa',
    'digest': 'ceed111913ef5f3efaffca632f2d8ef474faa02b09411548e16f7953a133d675',
    'artifact': 17915650998,
    'checksum': 'sha256:fde7c0673cf067aa93ab72874c5a5833d5f9e2bee640fa5c7dba8e9a6b6892e1',
}

# Exact .77 first owner cold dispatch; native audit and EPUB checks completed,
# then pre-offline compression test mistakenly imported the not-yet-staged
# offline manager. The repaired successor must rerun every non-editorial gate.
V77_LATE_FAILURE = {
    'run': 51965280462, 'attempt': 1, 'job': 160667522218,
    'sha': '57ba3d8593c0d121ba2a63e34062549a5681e9ca',
    'branch': 'release/full/57ba3d8593c0d121ba2a63e34062549a5681e9ca',
    'digest': '6fb6646c95f2702e3f49a0ae3744cfb8540bb521990d54355f5063b5868af50c',
    'artifact': 17920206858,
    'checksum': 'sha256:6c6d89cd1dd7437a5123672b187451bb2cb44411299f5ea535950a01a824e74c',
}

def exact_late_failure_job(api, artifact, expected):
    # Only individually reviewed immutable producer receipts.
    failure_step = 39
    if artifact.get('id') == V77_LATE_FAILURE['artifact']:
        p = V77_LATE_FAILURE
        skipped = (5,)
        failure_step = 36
    elif artifact.get('id') == V76_LATE_FAILURE['artifact']:
        p = V76_LATE_FAILURE
        skipped = (5,)
    elif artifact.get('id') == V74_LATE_FAILURE['artifact']:
        p = V74_LATE_FAILURE
        skipped = (5,)
    else:
        p = V69_LATE_FAILURE
        skipped = (5,23)
    if (artifact.get('id') != p['artifact'] or artifact.get('digest') != p['checksum'] or
        expected != receipt(p['digest'],p['run'],p['attempt'],p['sha'],p['branch'])):
        return None
    run = get(api, f"/actions/runs/{p['run']}")
    branch = p['branch']
    if not (run.get('id') == p['run'] and run.get('run_attempt') == p['attempt']
            and run.get('head_sha') == p['sha'] and run.get('head_branch') == branch
            and run.get('workflow_id') == WORKFLOW_ID
            and run.get('repository',{}).get('id') == REPOSITORY_ID
            and run.get('head_repository',{}).get('id') == REPOSITORY_ID
            and run.get('event') == 'workflow_dispatch'
            and run.get('path') in (proof.WORKFLOW_PATH,proof.WORKFLOW_PATH+'@'+branch)
            and run.get('actor',{}).get('login','').lower() == 'darethehair'
            and run.get('triggering_actor',{}).get('login','').lower() == 'darethehair'
            and run.get('status') == 'completed' and run.get('conclusion') == 'failure'):
        return None
    jobs = api.list(f"/actions/runs/{p['run']}/attempts/{p['attempt']}/jobs",'jobs')
    if len(jobs) != 1:
        return None
    job = jobs[0]
    if not (job.get('id') == p['job'] and job.get('run_id') == p['run']
            and job.get('head_sha') == p['sha'] and job.get('head_branch') == branch
            and job.get('name') == proof.JOB_KEY and job.get('status') == 'completed'
            and job.get('conclusion') == 'failure'):
        return None
    rows = job.get('steps',[])
    if (type(rows) is not list or any(type(s.get('number')) is not int for s in rows)
            or len({s['number'] for s in rows}) != len(rows)):
        return None
    by_number = {s['number']:s for s in rows}
    # Exact first-attempt workflow sequence, including the exact expected skips for that producer.
    # Any changed, absent, cancelled or earlier failed step invalidates proof.
    for n in range(1,failure_step):
        step = by_number.get(n,{})
        if (step.get('status') != 'completed' or
                step.get('conclusion') != ('skipped' if n in skipped else 'success')):
            return None
    required = {2:'Require owner authorization for this exact full run',
                20:'Test native readers', 24:COLD,25:SAVE,26:RECORD,27:UPLOAD,
                30:'Validate actual EPUB downloads with W3C EPUBCheck',
                33:'Render EPUBs in an independent reading engine',
                36:'Compress verified NT deployment and retest browser',
                38:'Verify actual streaming narration in browser'}
    if not all(by_number.get(n,{}).get('name') == name for n,name in required.items()):
        return None
    if not (all(s.get('status') == 'completed' and s.get('conclusion') in
                ('success','skipped','failure') for s in rows)
            and [s['number'] for s in rows if s.get('conclusion') == 'failure'] == [failure_step]
            and by_number[failure_step].get('name') == required.get(failure_step,'Stage explicit unified offline adapter and run offline browser checks')
            and all(by_number.get(n,{}).get('conclusion')=='skipped' for n in range(failure_step+1,40))
            and by_number.get(40,{}).get('name') == 'Prepare complete verified release'
            and by_number[40].get('conclusion') == 'skipped'):
        return None
    return job

def receipt(digest,run_id,attempt,sha,branch):
    return dict(schema=1,execution='cold-full',digest=digest,run_id=run_id,
                attempt=attempt,sha=sha,branch=branch,widths=[1280,390],
                repository_id=REPOSITORY_ID,workflow_id=WORKFLOW_ID)

def read_receipt(archive, expected_hash):
    if (not isinstance(archive,bytes) or not 1<=len(archive)<=proof.LIMIT or
        not isinstance(expected_hash,str) or not hmac.compare_digest(
            'sha256:'+hashlib.sha256(archive).hexdigest(), expected_hash)):
        raise ValueError('receipt archive checksum changed')
    with zipfile.ZipFile(BytesIO(archive)) as z:
        rows=z.infolist()
        if len(rows)!=1 or rows[0].filename!='native-editorial.json' or not 1<=rows[0].file_size<=4096 or rows[0].flag_bits&1:
            raise ValueError('invalid receipt members')
        value=json.loads(z.read(rows[0]).decode(),object_pairs_hook=proof.duplicate_free)
    return value

def candidate(api,artifact,digest,current_run):
    src=artifact.get('workflow_run',{})
    rid=src.get('id')
    if (not proof.positive(rid) or rid==current_run or
        src.get('repository_id')!=REPOSITORY_ID or src.get('head_repository_id')!=REPOSITORY_ID or
        artifact.get('name')!=PREFIX+digest or artifact.get('expired') is not False or
        not proof.positive(artifact.get('id')) or not proof.positive(artifact.get('size_in_bytes')) or
        artifact['size_in_bytes']>proof.LIMIT):
        return False
    value=read_receipt(api.archive(artifact['id']),artifact.get('digest'))
    if type(value) is not dict or not proof.positive(value.get('attempt')):
        return False
    expected=receipt(digest,rid,value['attempt'],src.get('head_sha'),src.get('head_branch'))
    if set(value)!=set(expected) or any(type(value[k]) is not type(v) or value[k]!=v for k,v in expected.items()) or any(type(w) is not int for w in value['widths']):
        return False
    job=verified_job(api,rid,expected['sha'],expected['branch'],expected['attempt'],True)
    if not job:
        job=exact_late_failure_job(api,artifact,expected)
    if not job:
        return False
    created=proof.timestamp(artifact['created_at'])
    return proof.timestamp(job['started_at'])<=created<=proof.timestamp(job['completed_at'])

# One exact migration, not a broader allowlist. The new digest includes every
# file in the current v1 inventory except the already-approved worker scripts,
# as well as the exact test harness and runner environment. Keep the former
# receipt in its original schema, origin and checksum; never emit a new marker.
RESTORATION_EQUIVALENCE = {
    'target': '9d282db6c2c73f9de9b6532b6ba6df755b0cec43eaa01b90cb3a629659c96ef1',
    'source': 'abe0cd0cef4c2429e129741970ffd18c9c13ad50f78c6a5c285eac8c5c321642',
    'sha': 'f7cccc6f57ffe62b55c52c53f080ddc036c44308',
    'run': 50333095646,
    'artifact': 17244358420,
    'checksum': 'sha256:5387ed30d4b47ad324f743a3602d88ce43e77e2780a41f4ed86d9ce424f0c0a9',
}

def restoration_source(api, digest, current_run):
    # DirectBible v0.3.10: separate exact candidate, independently compared
    # against the original full cold run. This does not authorize unknown
    # manifests, changed runtimes or a chain of inherited partial receipts.
    case = '62c794a98e60f1a4f800451d41d94cf107c8ea73cddb56f663182a987f3541b8'
    e = RESTORATION_EQUIVALENCE
    if digest not in (e['target'], case) or current_run == e['run']:
        return None
    candidates = api.list('/actions/artifacts','artifacts',name=PREFIX+e['source'])
    matches = [a for a in candidates if a.get('id') == e['artifact']
        and a.get('digest') == e['checksum'] and a.get('workflow_run',{}).get('id') == e['run']
        and a.get('workflow_run',{}).get('head_sha') == e['sha']]
    if len(matches) == 1 and candidate(api,matches[0],e['source'],current_run):
        return e['run']
    return None

def lookup(api,digest,current_run):
    if not HEX.fullmatch(digest):
        return None
    try:
        migrated = restoration_source(api,digest,current_run)
        if migrated is not None:
            return migrated
    except (AttributeError, KeyError, OSError, RuntimeError, TypeError, ValueError, zipfile.BadZipFile):
        pass
    # A reviewed baseline is durable even after Actions expires the archive.
    # Its successful run and exact cold job must still be independently verified.
    if digest==BASELINE['digest'] and current_run!=BASELINE['run']:
        b=BASELINE
        try:
            job=verified_job(api,b['run'],b['sha'],b['branch'],b['attempt'],False)
            if job and job['id']==b['job']:
                return b['run']
        except (AttributeError,KeyError,OSError,RuntimeError,TypeError,ValueError):
            pass
    try:
        artifacts=api.list('/actions/artifacts','artifacts',name=PREFIX+digest)
        for a in artifacts:
            try:
                if candidate(api,a,digest,current_run):
                    return a['workflow_run']['id']
            except (AttributeError,KeyError,OSError,RuntimeError,TypeError,ValueError,zipfile.BadZipFile):
                continue
    except (AttributeError,KeyError,OSError,RuntimeError,TypeError,ValueError):
        pass
    return None

def emit(digest,legacy,marker,dest):
    if not HEX.fullmatch(digest) or not HEX.fullmatch(legacy):
        raise ValueError('invalid digest')
    if json.loads(Path(marker).read_text(),object_pairs_hook=proof.duplicate_free)!={'schema':1,'digest':legacy,'passed_widths':[1280,390]}:
        raise ValueError('missing exact cold marker')
    if (os.environ.get('GITHUB_REPOSITORY')!=REPO or
        int(os.environ.get('GITHUB_REPOSITORY_ID','0'))!=REPOSITORY_ID or
        os.environ.get('GITHUB_JOB')!=proof.JOB_KEY or
        os.environ.get('GITHUB_EVENT_NAME') not in ('push','workflow_dispatch') or
        os.environ.get('GITHUB_SHA')!=os.environ.get('GITHUB_WORKFLOW_SHA')):
        raise ValueError('unsupported producer context')
    ref=os.environ['GITHUB_REF']
    if not ref.startswith('refs/heads/'):
        raise ValueError('unsupported producer ref')
    value=receipt(digest,int(os.environ['GITHUB_RUN_ID']),int(os.environ['GITHUB_RUN_ATTEMPT']),
                  os.environ['GITHUB_SHA'],ref[len('refs/heads/'):])
    dest=Path(dest)
    dest.parent.mkdir(parents=True,exist_ok=True)
    with dest.open('x') as f:
        json.dump(value,f,sort_keys=True)

def main(argv):
    cmd,*args=argv
    if cmd=='digest' and len(args)==2:
        print(load_projection(*args))
    elif cmd=='lookup' and len(args)==1:
        # The workflow separately bypasses all reuse on force-cold dispatch.
        if (os.environ.get('GITHUB_REPOSITORY')!=REPO or
            int(os.environ.get('GITHUB_REPOSITORY_ID','0'))!=REPOSITORY_ID):
            return 1
        result=lookup(Actions(os.environ.get('ACTIONS_READ_TOKEN','')),args[0],
                      int(os.environ.get('GITHUB_RUN_ID','0')))
        if result is None:
            print('Native editorial evidence: no verified equivalent cold pass; full audit required.')
            return 1
        if result in (V69_LATE_FAILURE['run'], V74_LATE_FAILURE['run'], V76_LATE_FAILURE['run'], V77_LATE_FAILURE['run']):
            print(f'Native editorial evidence: verified both viewports from run {result}; its later release check failed and must be rerun.')
        else:
            print(f'Native editorial evidence: verified both viewports from successful run {result}.')
    elif cmd=='emit' and len(args)==4:
        emit(*args)
    else:
        raise ValueError('invalid evidence command')
    return 0

if __name__=='__main__':
    try:
        sys.exit(main(sys.argv[1:]))
    except (AttributeError,ImportError,IndexError,KeyError,OSError,RuntimeError,TypeError,ValueError,zipfile.BadZipFile):
        print('Native editorial evidence: invalid or unavailable; do not reuse.',file=sys.stderr)
        sys.exit(1)
