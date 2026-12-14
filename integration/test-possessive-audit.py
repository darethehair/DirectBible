"""Replay the triage positive and exclusion controls on two staged OT corpora."""
import argparse
from pathlib import Path
import subprocess
import sys

p = argparse.ArgumentParser(description=__doc__)
p.add_argument('pinned', type=Path, help='Unmodified OT corpus directory')
p.add_argument('edited', type=Path, help='Editorially rebuilt OT corpus directory')
args = p.parse_args()
scanner = Path(__file__).with_name('audit-possessive-links.py')

def scan(corpus):
    result = subprocess.check_output(
        [sys.executable, str(scanner), str(corpus), '--book', 'Ps'], text=True)
    fields = [line.split('\t') for line in result.splitlines()]
    *rows, count = fields
    assert count == ['total', str(len(rows))]
    assert all(r[0].startswith('lxx/swete/Ps/') and len(r) == 10 for r in rows)
    return result, {tuple(r[:5]) for r in rows}

before, a = scan(args.pinned)
after, b = scan(args.edited)
again, _ = scan(args.edited)
example = ('lxx/swete/Ps/5/10', '5/1', '6/1', '7/1', '7')
assert example in a and example not in b, 'Corrected ordinary possessive must leave the triage set'
for scope in [
    ('lxx/swete/Ps/17/36', '8/1'),  # substantival right hand
    ('lxx/swete/Ps/13/3', '18/1'),  # independently expressed instrumental with
]:
    assert not any(row[:2] == scope for row in a | b), scope
assert after == again, 'Repeated triage output changed on identical inputs'
print(f'Possessive audit controls passed; Greek Psalm signals {len(a)} -> {len(b)}.')
