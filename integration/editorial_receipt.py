"""Offline validation for exact-commit cold-pass evidence; not wired to CI."""
from datetime import datetime, timedelta
import hashlib
import hmac
from io import BytesIO
import json
import re
import zipfile

SCHEMA = 1
WORKFLOW_PATH = '.github/workflows/reuse-readers.yml'
JOB_KEY = 'stage'
COLD_STEP = 'Record proof of both cold editorial viewports'
UPLOAD_STEP = 'Upload exact cold editorial receipt'
LIMIT = 32768
WIDTHS = [1280, 390]
FIELDS = frozenset(('schema', 'execution', 'repository_id', 'workflow_id',
                    'sha', 'workflow_sha', 'run_id', 'attempt', 'job_key', 'digest',
                    'widths'))

def positive(value):
    return type(value) is int and value > 0

def timestamp(value):
    if not isinstance(value, str) or not re.fullmatch(
            r'\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|[+-]\d\d:\d\d)', value):
        raise ValueError('missing or invalid timestamp')
    return datetime.fromisoformat(value.replace('Z', '+00:00'))

def duplicate_free(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError('duplicate JSON key')
        result[key] = value
    return result

def read_receipt(archive, expected_sha):
    if (not isinstance(archive, bytes) or not 1 <= len(archive) <= LIMIT
            or not re.fullmatch(r'sha256:[0-9a-f]{64}', expected_sha or '')
            or not hmac.compare_digest('sha256:' + hashlib.sha256(archive).hexdigest(), expected_sha)):
        raise ValueError('invalid archive size or digest')
    with zipfile.ZipFile(BytesIO(archive), 'r') as z:
        entries = z.infolist()
        if len(entries) != 1 or entries[0].filename != 'receipt.json':
            raise ValueError('unexpected archive members')
        item = entries[0]
        if (not 1 <= item.file_size <= 4096 or item.flag_bits & 1
                or item.compress_type not in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED)):
            raise ValueError('invalid receipt member')
        with z.open(item) as reader:
            payload = reader.read(4097)
        if len(payload) != item.file_size:
            raise ValueError('invalid receipt length')
    value = json.loads(payload.decode('utf-8'), object_pairs_hook=duplicate_free)
    if type(value) is not dict or set(value) != FIELDS:
        raise ValueError('invalid receipt schema')
    return value

def artifact_name(run_id, attempt):
    if not positive(run_id) or not positive(attempt):
        raise ValueError('invalid run attempt')
    return f'directbible-cold-editorial-v1-{run_id}-{attempt}'

def producer_ok(ctx, run):
    """Allow main to reuse a cold dot push only for the identical verified commit."""
    ref = run.get('head_branch')
    return (
        ctx.get('forced_cold') is False and ctx.get('event') == 'push'
        and ctx.get('scope') == 'full' and ctx.get('ref') == 'refs/heads/main'
        and all(positive(ctx.get(k)) for k in ('repository_id', 'workflow_id', 'run_id'))
        and re.fullmatch(r'[0-9a-f]{40}', ctx.get('sha', '')) is not None
        and re.fullmatch(r'[0-9a-f]{64}', ctx.get('digest', '')) is not None
        and ctx.get('workflow_sha') == ctx.get('sha')
        and positive(run.get('id')) and run.get('id') != ctx['run_id']
        and positive(run.get('run_attempt')) and run.get('event') == 'push'
        and run.get('status') == 'completed' and run.get('conclusion') == 'success'
        and run.get('head_sha') == ctx['sha'] and run.get('workflow_id') == ctx['workflow_id']
        and run.get('repository', {}).get('id') == ctx['repository_id']
        and run.get('head_repository', {}).get('id') == ctx['repository_id']
        and isinstance(ref, str) and re.fullmatch(r'dot/[a-z0-9][a-z0-9/-]*', ref) is not None
        and run.get('path') in (WORKFLOW_PATH, WORKFLOW_PATH + '@' + ref)
    )

def check(ctx, run, job, artifact, archive, *, attempt_from_endpoint, now):
    """Caller must fetch job listing from the exact run-attempt endpoint.

    API jobs need not have a run_attempt property; the authenticated endpoint
    binds this argument. On any malformed input or unavailable evidence: cold.
    """
    try:
        if not producer_ok(ctx, run) or not positive(attempt_from_endpoint) or attempt_from_endpoint != run['run_attempt']:
            return False
        if (not positive(job.get('id')) or job.get('run_id') != run['id']
                or job.get('head_sha') != ctx['sha']
                or job.get('head_branch') != run['head_branch']
                or job.get('name') != JOB_KEY or job.get('status') != 'completed'
                or job.get('conclusion') != 'success'):
            return False
        for name in (COLD_STEP, UPLOAD_STEP):
            steps = [s for s in job.get('steps', []) if s.get('name') == name]
            if len(steps) != 1 or steps[0].get('conclusion') != 'success' or steps[0].get('status') != 'completed':
                return False
        src = artifact.get('workflow_run', {})
        if (not positive(artifact.get('id')) or artifact.get('expired') is not False
                or artifact.get('name') != artifact_name(run['id'], run['run_attempt'])
                or not positive(artifact.get('size_in_bytes')) or artifact['size_in_bytes'] > LIMIT
                or src.get('id') != run['id'] or src.get('head_sha') != ctx['sha']
                or src.get('head_branch') != run['head_branch']
                or src.get('head_repository_id') != ctx['repository_id']
                or src.get('repository_id') != ctx['repository_id']):
            return False
        created = timestamp(artifact['created_at'])
        if not (timestamp(job['started_at']) <= created <= timestamp(job['completed_at'])
                and timedelta(0) <= now - created <= timedelta(hours=48)
                and now < timestamp(artifact['expires_at'])):
            return False
        expected = dict(schema=SCHEMA, execution='cold-full', repository_id=ctx['repository_id'],
                        workflow_id=ctx['workflow_id'], sha=ctx['sha'], workflow_sha=ctx['workflow_sha'],
                        run_id=run['id'], attempt=run['run_attempt'], job_key=JOB_KEY,
                        digest=ctx['digest'], widths=WIDTHS)
        received = read_receipt(archive, artifact.get('digest'))
        if type(received["widths"]) is not list or any(type(width) is not int for width in received["widths"]):
            return False
        return all(type(received[k]) is type(v) and received[k] == v for k, v in expected.items())
    except (AttributeError, KeyError, OSError, OverflowError, RuntimeError, TypeError, ValueError, zipfile.BadZipFile):
        return False
