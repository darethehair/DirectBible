"""Draft fixed-origin Actions receipt transport. Not enabled in CI."""
from datetime import datetime, timezone
import json
import re
from urllib.error import HTTPError
from urllib.parse import urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

import editorial_receipt as proof

API = 'https://api.github.com'
REPO = 'darethehair/DirectBible'
REPOSITORY_ID = 1494492053
WORKFLOW_ID = 451713259
VERSION = '2022-11-28'
MAX_JSON = 524288
MAX_ROWS = 30

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, request, fp, code, msg, headers, newurl):
        return None

def bounded(response, limit):
    length = response.headers.get('Content-Length')
    if length is not None and not (length.isascii() and length.isdecimal() and int(length) <= limit):
        raise ValueError('oversize response')
    if response.headers.get('Content-Encoding', 'identity').lower() != 'identity':
        raise ValueError('unexpected content encoding')
    data = response.read(limit+1)
    if len(data) > limit:
        raise ValueError('oversize response')
    return data

def allow_storage(url):
    target = urlsplit(url)
    hostname = target.hostname or ''
    # HTTPS only, exact service host boundary, no userinfo/nonstandard ports.
    return (target.scheme == 'https' and target.username is None
            and target.password is None and target.port in (None,443)
            and not target.fragment and bool(target.query)
            and any(hostname.endswith('.'+suffix) for suffix in
                    ('blob.core.windows.net', 'actions.githubusercontent.com')))

class Actions:
    def __init__(self, token, opener=None):
        if not token or len(token) > 512 or any(c not in 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-' for c in token):
            raise ValueError('missing or invalid Actions token')
        self.token = token
        self.opener = opener or build_opener(NoRedirect())

    def request(self, path):
        if not path.startswith('/actions/') or path.startswith('//') or '..' in path:
            raise ValueError('invalid fixed API path')
        return self.opener.open(Request(API+'/repos/'+REPO+path, headers={
            'Accept':'application/vnd.github+json', 'X-GitHub-Api-Version':VERSION,
            'Authorization':'Bearer '+self.token, 'User-Agent':'DirectBible-cold-receipt',
            'Accept-Encoding':'identity',
        }),timeout=8)

    def list(self, path, key, **params):
        with self.request(path+'?'+urlencode(dict(params,per_page=MAX_ROWS))) as r:
            if r.status != 200 or r.headers.get('Link'):
                raise ValueError('incomplete API result')
            body=json.loads(bounded(r,MAX_JSON).decode('utf-8'),
                            object_pairs_hook=proof.duplicate_free)
        rows=body[key]
        if (type(rows) is not list or len(rows)>MAX_ROWS
                or type(body['total_count']) is not int or len(rows)!=body['total_count']):
            raise ValueError('incomplete API result')
        return rows

    def archive(self, artifact_id):
        if not proof.positive(artifact_id):
            raise ValueError('invalid artifact ID')
        try:
            with self.request(f'/actions/artifacts/{artifact_id}/zip') as r:
                if r.status != 200:
                    raise ValueError('unexpected archive status')
                return bounded(r,proof.LIMIT)
        except HTTPError as err:
            with err:
                if err.code != 302:
                    raise
                target=err.headers.get('Location','')
        if not allow_storage(target):
            raise ValueError('unexpected artifact origin')
        # Never forward Authorization, API headers or cookies to signed storage.
        with self.opener.open(Request(target,headers={'Accept-Encoding':'identity'}),timeout=8) as r:
            if r.status != 200:
                raise ValueError('unexpected storage status')
            return bounded(r,proof.LIMIT)

    def find(self, ctx, now=None):
        """Return a selected verified receipt producer or None. No assertion runs here."""
        try:
            if not (ctx['repository_id']==REPOSITORY_ID and ctx['workflow_id']==WORKFLOW_ID
                    and ctx['forced_cold'] is False and ctx['event']=='push'
                    and ctx['ref']=='refs/heads/main' and ctx['scope']=='full'
                    and ctx['workflow_sha']==ctx['sha'] and re.fullmatch('[0-9a-f]{40}',ctx['sha'])):
                return None
            now=now or datetime.now(timezone.utc)
            runs=self.list(f'/actions/workflows/{WORKFLOW_ID}/runs','workflow_runs',
                           head_sha=ctx['sha'],event='push')
            matches=[r for r in runs if proof.producer_ok(ctx,r)]
            if len(matches)!=1:
                return None
            run=matches[0]
            run_id,attempt=run['id'],run['run_attempt']
            jobs=self.list(f'/actions/runs/{run_id}/attempts/{attempt}/jobs','jobs')
            jobs=[j for j in jobs if j.get('name')==proof.JOB_KEY]
            if len(jobs)!=1:
                return None
            name=proof.artifact_name(run_id,attempt)
            artifacts=self.list(f'/actions/runs/{run_id}/artifacts','artifacts',name=name)
            artifacts=[a for a in artifacts if a.get('name')==name and a.get('expired') is False]
            if len(artifacts)!=1:
                return None
            artifact=artifacts[0]
            archive=self.archive(artifact['id'])
            if not proof.check(ctx,run,jobs[0],artifact,archive,attempt_from_endpoint=attempt,now=now):
                return None
            return {'run_id':run_id,'attempt':attempt,'job_id':jobs[0]['id'],'artifact_id':artifact['id']}
        except (AttributeError, KeyError, OSError, RuntimeError, TypeError, ValueError):
            # No response body, signed URL, token or private data in the status log.
            return None
