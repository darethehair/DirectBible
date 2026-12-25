"""Rebind staged OT reading-plan weights to the exact editorial corpus index.

The embedded weights are a reviewed canonical MT sequence, not a whole LXX
fingerprint. Before renewing the strict runtime full-index digest, verify the
ordered MT IDs and every Direct English word count against the staged corpus.
A changed MT order or weight requires explicit plan review; LXX-only changes
and content-addressed shard renames cannot invalidate an otherwise valid plan.
"""
import base64
import hashlib
import json
import re

FRAME = re.compile(rb'dbPlanFrame\.srcdoc=("(?:[^"\\]|\\.)*");')
WEIGHTS = re.compile(r'const planWeightData=(\{[^\n]*\});')

def sha(data):
    return hashlib.sha256(data).hexdigest()

def mt_navigation_digest(ids):
    return sha(json.dumps(ids, ensure_ascii=True, separators=(',', ':')).encode())

def bind_plan_index(shell, index_bytes, mt_counts):
    matches = list(FRAME.finditer(shell))
    if len(matches) != 1:
        raise ValueError('Expected exactly one reading-plan iframe')
    m = matches[0]
    plan = json.loads(m[1])
    weights_match = WEIGHTS.findall(plan)
    if len(weights_match) != 1:
        raise ValueError('Expected exactly one reading-plan weight record')
    weights = json.loads(weights_match[0])
    if weights.get('schema') != 1 or weights.get('encoding') != 'uint8-base64-native-order':
        raise ValueError('Unrecognized reading-plan weight schema')
    ids = [row['id'] for row in json.loads(index_bytes)['navigation'] if row['id'].startswith('mt/')]
    if len(ids) != 23213 or len(set(ids)) != len(ids) or set(mt_counts) != set(ids):
        raise ValueError('Reading-plan MT native inventory changed; review required')
    if weights.get('sourceMTNavigationSHA256') != mt_navigation_digest(ids):
        raise ValueError('Reading-plan MT native order changed; review required')
    raw = base64.b64decode(weights['bytes'], validate=True)
    if len(raw) != len(ids):
        raise ValueError('Reading-plan weight inventory changed; review required')
    mismatch = [(ref, old, mt_counts[ref]) for ref, old in zip(ids, raw, strict=True)
                if old != mt_counts[ref] or old < 1]
    if mismatch:
        raise ValueError(f'Reading-plan MT word weights changed; review required: {mismatch[:5]}')
    old = weights.get('sourceIndexSHA256', '')
    if not re.fullmatch(r'[0-9a-f]{64}', old):
        raise ValueError('Invalid previous reading-plan index fingerprint')
    new = sha(index_bytes)
    # Retain the existing escaped HTML and full-index byte verification. Only
    # update the exact embedded hash after validating the underlying MT input.
    pattern = ('\\"sourceIndexSHA256\\":\\"'+old+'\\"').encode()
    replacement = ('\\"sourceIndexSHA256\\":\\"'+new+'\\"').encode()
    if m[1].count(pattern) != 1:
        raise ValueError('Expected exactly one escaped reading-plan fingerprint')
    changed_frame = m[1].replace(pattern, replacement, 1)
    result = shell[:m.start(1)] + changed_frame + shell[m.end(1):]
    return result, {'sourceIndexSHA256': new, 'sourceMTNavigationSHA256': mt_navigation_digest(ids),
                    'mtRecords': len(ids), 'weightSHA256': sha(raw)}
