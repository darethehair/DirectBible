"""Normalize the exact, already published interface-only release inputs.

This is after raw native verification. Preserve decompressed Scripture exactly
and preserve the public map's existing attribution; do not silently accept any
new corpus or geometry. Future native changes require refreshed reviewed pins.
"""
import gzip,hashlib,json,re
from pathlib import Path
HERE=Path(__file__).resolve().parent
def sha(b):return hashlib.sha256(b).hexdigest()
def atomic(p,b):
 temp=p.with_name(p.name+'.published-normalization-tmp')
 temp.write_bytes(b);temp.replace(p)
def normalize(stage):
 pins=json.loads((HERE/'published-nt-gzip-pins.json').read_text())
 assert len(pins['chapters'])==260
 actual={p.relative_to(stage).as_posix() for p in (stage/'nt/data').glob('*/*.json.gz')}
 assert actual==set(pins['chapters']),'Changed NT chapter inventory needs a separately validated publication'
 receipt={'publicRevision':pins['publicRevision'],'gzip':{},'context':{}}
 for rel,record in pins['chapters'].items():
  assert re.fullmatch(r'nt/data/[a-z0-9]+/\d+\.json\.gz',rel)
  p=stage/rel;b=p.read_bytes()
  assert len(b)==record['bytes'] and b[:9]==bytes.fromhex('1f8b08000000000000') and b[9] in (3,255),rel
  assert sha(gzip.decompress(b))==record['raw'],rel
  normalized=b[:9]+b'\xff'+b[10:]
  assert sha(normalized)==record['published'] and gzip.decompress(normalized)==gzip.decompress(b),rel
  receipt['gzip'][rel]={'before':sha(b),'published':sha(normalized),'raw':record['raw']}
  if b!=normalized:atomic(p,normalized)
 p=stage/'nt/geography/generated/context.json';b=p.read_bytes();old=sha(b)
 published='212f8900d8e7cedcbe90707a24bb70fdda982419f4329bab8253642ec685daaf'
 native='6c141da29121c77afc798fc0d8594bc041257e4ce399c62838ebbfabb8bd7a0f'
 if old==native:
  o=json.loads(b);assert o['source']=='Natural Earth 1:50m, public domain, f1890d9f152c896d250a77557a5751a93d494776' and 'geometryLicenses' not in o
  o['source']+='; Sea of Galilee geometry © OpenStreetMap contributors, ODbL 1.0'
  o['geometryLicenses']={'Natural Earth':'public domain','Sea of Galilee':'https://opendatacommons.org/licenses/odbl/1-0/'}
  d=(json.dumps(o,ensure_ascii=False,separators=(',',':'))+'\n').encode()
  assert sha(d)==published,'Map geometry or attribution changed unexpectedly'
  atomic(p,d)
 else:assert old==published,'Map context has changed; separate reviewed publication required'
 receipt['context']={'before':old,'published':published,'geometryChanged':False,'restoredExistingAttribution':old==native}
 print('Exact predecessor normalization: 260 unchanged NT raw chapters, deterministic published gzip header, existing map attribution.')
 return receipt
