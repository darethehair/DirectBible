#!/usr/bin/env python3
"""Cold shadow pilot: partition the unchanged legacy audit; never authorize reuse."""
import ast
import concurrent.futures
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time
from urllib.parse import urlsplit

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SOURCE = ROOT / 'integration/editorial-browser.py'
GROUPS = ('mt', 'lxx', 'nt')
WIDTHS = (1280, 390)
START = '  for r,(label,words,direct,literal) in SCOPED_ARTICLES_AND_DATIVE_CASES.items():'
NT = "  for slug,v,sid,eng in [('1corinthians',1,'s16','testimony'),('hebrews',9,'s20','apart from')]:"
AFTER = '  verify_swete_ear(p,width)'
END = '  p.close()\n b.close()'
OBS = re.compile(r'^(1280|390) ((?:mt/|lxx/|[a-z0-9]+ \d+).*)$')

def partition(source):
    markers = [START, NT, AFTER, END]
    if any(source.count(m) != 1 for m in markers):
        raise ValueError('Legacy boundaries changed; inspect before repartitioning')
    a,b,c,d = (source.index(m) for m in markers)
    if not a < b < c < d:
        raise ValueError('Unexpected legacy ordering')
    head, early, nt, late, tail = source[:a], source[a:b], source[b:c], source[c:d], source[d:]
    if head + early + nt + late + tail != source:
        raise AssertionError('Partition lost source')
    # Validate complete original AST and the two unfiltered blocks.
    ast.parse(source)
    ast.parse(head + early + late + tail)
    ast.parse(head + nt + tail)
    return head, early, nt, late, tail

def program(group, source, selected=False, fault=None, dependency=False):
    head, early, nt, late, tail = partition(source)
    hook = '  p.set_default_timeout(30000)\n'
    if head.count(hook) != 1:
        raise ValueError('Browser setup changed')
    head = head.replace(hook, hook + ('  _dependency_setup(p)\n' if dependency else '  p.on("request", _pilot_request)\n'))
    tree = ast.parse(head + (nt if group == 'nt' else early + late) + tail)
    if selected:
        if group != 'lxx':
            raise ValueError('Book pilot is LXX only')
        for fn in (n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name in ('verify_swete_ear','verify_swete_foot')):
            loops = [n for n in fn.body if isinstance(n, ast.For)]
            if len(loops) != 2 or ast.unparse(loops[0].body[0]) != "r = c['ref']":
                raise ValueError('Metadata helper structure changed')
            for loop, index in zip(loops, (1,0), strict=True):
                guard = ast.parse('if not _pilot_select(r): continue').body[0]
                loop.body.insert(index, ast.copy_location(guard, loop.body[index]))
    if group != 'nt':
        outer = tree.body[-1]
        if not isinstance(outer, ast.With) or len(outer.body) != 3:
            raise ValueError('Unexpected browser structure')
        viewport = outer.body[1]
        if not isinstance(viewport, ast.For):
            raise ValueError('Unexpected viewport structure')
        body = viewport.body
        # Exact setup: width validation, new page, timeout, request listener.
        if len(body) < 6 or not isinstance(body[0], ast.If):
            raise ValueError('Unexpected viewport setup')
        kept = body[:4]
        for node in body[4:-1]:
            if isinstance(node, ast.For):
                if not any(isinstance(x, ast.Name) and x.id == 'r' and isinstance(x.ctx, ast.Store) for x in ast.walk(node.target)):
                    raise ValueError('Unclassified loop: ' + ast.unparse(node.target))
                guard = ast.parse("if not r.startswith(" + repr(group + '/') + ") or (" + ("not _pilot_select(r)" if selected else "False") + "): continue").body[0]
                if fault and ast.unparse(node.iter) == 'SWETE_LOOKUP_CASES':
                    if fault == 'wrong-surface':
                        anchor = 'expect(dest).to_have_text(eng)'
                        injection = """if r == 'lxx/swete/Deut/1/43':
    dest.evaluate("(e) => {e.textContent = 'PILOT_WRONG_SURFACE'}")
    print('PILOT_INJECTED_SURFACE', flush=True)"""
                    elif fault == 'extra-owner':
                        anchor = '''active = card.locator('.layer-original button.active').evaluate_all('(ts) => ts.map(n => n.dataset.token)')'''
                        injection = """if r == 'lxx/swete/Deut/1/43':
    card.locator('.layer-original button:not(.active)').first.evaluate("(e) => e.classList.add('active')")
    print('PILOT_INJECTED_OWNER', flush=True)"""
                    else:
                        raise ValueError('Unknown fault')
                    matches = [i for i,n in enumerate(node.body) if ast.dump(n) == ast.dump(ast.parse(anchor).body[0])]
                    if len(matches) != 1:
                        raise ValueError('Fault anchor changed: ' + anchor)
                    i = matches[0]
                    node.body[i:i] = [ast.copy_location(ast.parse(injection).body[0], node.body[i])]
                node.body.insert(0, ast.copy_location(guard, node.body[0]))
                kept.append(node)
            elif isinstance(node, ast.Expr) and isinstance(node.value, ast.Call) and isinstance(node.value.func, ast.Name) and node.value.func.id in ('verify_swete_ear','verify_swete_foot'):
                if group == 'lxx':
                    kept.append(node)
            elif isinstance(node, ast.Assign) and len(node.targets) == 1 and isinstance(node.targets[0], ast.Name) and node.targets[0].id in ('last_lookup_url','last_ot_url'):
                kept.append(node)
            else:
                raise ValueError('Unclassified OT statement: ' + ast.dump(node)[:250])
        kept.append(body[-1])
        viewport.body = kept
    return compile(ast.fix_missing_locations(tree), str(SOURCE), 'exec')

def worker(group, width, output):
    os.environ['DIRECTBIBLE_EDITORIAL_WIDTH'] = str(width)
    requests = set()
    def request(req):
        u = urlsplit(req.url)
        requests.add((u.scheme, u.netloc, u.path))
    code = program(group, SOURCE.read_text())
    ns = {'__name__':'__main__','__file__':str(SOURCE),'_pilot_request':request}
    exec(code, ns)
    output.write_text(json.dumps(sorted(requests), ensure_ascii=False) + '\n')

def run_group(group, width, output, expected, digest):
    key = f'{group}-{width}'
    log = output / (key + '.log')
    requests = output / (key + '-requests.json')
    t = time.monotonic()
    with log.open('w') as stream:
        result = subprocess.run([sys.executable, '-u', str(Path(__file__).resolve()), 'worker', group, str(width), str(requests)], stdout=stream, stderr=subprocess.STDOUT, timeout=3000)
    if result.returncode:
        print(log.read_text()[-12000:], flush=True)
        raise RuntimeError(f'{key} failed: {result.returncode}')
    observations = []
    for line in log.read_text().splitlines():
        m = OBS.fullmatch(line.strip())
        if m:
            if int(m[1]) != width:
                raise AssertionError('Wrong viewport')
            observations.append(m[2])
    if observations != expected:
        mismatch = next((i for i,(a,b) in enumerate(zip(observations,expected)) if a!=b), min(len(observations),len(expected)))
        raise AssertionError(f'{key} observation mismatch at {mismatch}: got {observations[mismatch:mismatch+2]!r}; expected {expected[mismatch:mismatch+2]!r}; counts {len(observations)}/{len(expected)}')
    # Initial fingerprint intentionally covers BOTH staged editions and legacy
    # test/runtime dependencies. Request trace is evidence, not a safe closure.
    receipt = {'schema':1,'mode':'shadow-only','group':group,'width':width,
               'full_dependency_digest':digest,'pilot_sha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
               'observation_sha256':hashlib.sha256(json.dumps(observations,ensure_ascii=False,separators=(',',':')).encode()).hexdigest(),
               'observations':len(observations),'seconds':round(time.monotonic()-t,2),
               'requests':json.loads(requests.read_text()),'passed':True}
    (output/(key+'-receipt.json')).write_text(json.dumps(receipt,indent=2,ensure_ascii=False)+'\n')
    print(f'{key}: {len(observations)} identical observations, {receipt["seconds"]}s, {len(receipt["requests"])} request paths', flush=True)
    return receipt

def main(output, digest):
    if not re.fullmatch('[a-f0-9]{64}',digest):
        raise ValueError('Missing full dependency fingerprint')
    output.mkdir(parents=True,exist_ok=True)
    baseline=json.loads((HERE/'baseline.json').read_text())
    # Compile every partition before launching any browser.
    source=SOURCE.read_text()
    for group in GROUPS: program(group,source)
    def viewport(width):
        return [run_group(group,width,output,baseline['groups'][group],digest) for group in GROUPS]
    started=time.monotonic()
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        results=list(pool.map(viewport,WIDTHS))
    summary={'mode':'shadow-only','baseline_job':baseline['source_job'],'wall_seconds':round(time.monotonic()-started,2),'groups':results}
    (output/'summary.json').write_text(json.dumps(summary,indent=2,ensure_ascii=False)+'\n')
    print(f'All six cold groups matched baseline in {summary["wall_seconds"]}s. No cache or release authorization.',flush=True)

if __name__=='__main__':
    if sys.argv[1]=='worker':
        worker(sys.argv[2],int(sys.argv[3]),Path(sys.argv[4]))
    elif sys.argv[1]=='check':
        for group in GROUPS: program(group,SOURCE.read_text())
        print('All group partitions compiled')
    else:
        main(Path(sys.argv[1]),sys.argv[2])
