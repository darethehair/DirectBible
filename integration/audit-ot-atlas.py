#!/usr/bin/env python3
"""Validate embedded or JSON atlas dataset against authenticated native corpus shards.
Use a pinned exact final corpus for release candidate review; baseline membership
can be checked separately but never substitute baseline for published evidence.
"""
import argparse,gzip,hashlib,json,math,re
from pathlib import Path
def get_data(p):
 s=p.read_text()
 if p.suffix=='.json':return json.loads(s)
 m=re.search(r'// OT atlas: reuse the shipped atlas projection[\s\S]*?const dataset=(\{[^\n]+\});',s)
 if not m:raise ValueError("Atlas dataset missing")
 return json.loads(m[1])
def verify(data,index,dirs):
 assert data['schema']==1 and data['sites'] and data['journeys']
 sources={x['id']:x for x in data['sources']};sites={x['id']:x for x in data['sites']};journeys={x['id']:x for x in data['journeys']}
 assert len(sources)==len(data['sources']) and len(sites)==len(data['sites']) and len(journeys)==len(data['journeys'])
 ids=set();total_occurrences=0;primary=0;alternatives=0
 def refs(obj,fields=('refs','contextRefs')):
  nonlocal total_occurrences
  for field in fields:
   for ed,arr in obj.get(field,{}).items():
    assert ed in ('mt','lxx') and len(arr)==len(set(arr))
    for id in arr:
     assert re.fullmatch(r'(?:mt/wlc|lxx/swete(?:-old-greek)?)/[A-Za-z0-9-]+/\d+/\d+(?:/p\d+)?',id) and id.startswith(ed+'/'),id
     ids.add(id);total_occurrences+=1
 def coord(x):
  lat,lon=x.get('lat'),x.get('lon')
  assert (lat is None)==(lon is None)
  if lat is None:return False
  assert isinstance(lat,(int,float)) and isinstance(lon,(int,float)) and math.isfinite(lat) and math.isfinite(lon) and 20<=lat<=45 and 20<=lon<=55,(x.get('id') or x.get('name'),lat,lon)
  e=x.get('coordinateEvidence')
  assert e and e['upstream']['type'] in ('wikidata','geonames'),x.get('id') or x.get('name')
  a,b=map(float,e['originalLonLat'].split(','))
  assert abs(a-lon)<=.000051 and abs(b-lat)<=.000051,(x.get('id') or x.get('name'),lon,lat,e['originalLonLat'])
  return True
 for src in sources.values():
  assert re.match(r'^https?://',src['url']) and src['license'] and src.get('credit') is not None
 for s in sites.values():
  assert s['confidence'] in ('established','probable','disputed','unknown','region') and s['name'] and s['description']
  assert s.get('sourceIds') and set(s['sourceIds'])<=sources.keys()
  p=coord(s);primary+=p
  if s['confidence'] in ('disputed','unknown','region'):assert not p,s['id']
  for c in s.get('candidates',[]):
   assert c.get('name') and c.get('sourceIds') and set(c['sourceIds'])<=sources.keys()
   alternatives+=coord(c)
  refs(s)
 for j in journeys.values():
  assert j['routeKind']=='schematic-textual-order' and j['description'] and j['stops']
  for stop in j['stops']:
   assert stop['siteId'] in sites and stop.get('refs'),stop
   refs(stop,('refs',))
 # Read only books actually linked to the candidate. Exact content-addressed
 # bytes prevent incorrect substitution of pre-final or unrelated files.
 idx=json.loads(index.read_text());nav=idx['navigation'];parts=idx['parts']['verses'];nav_ids=[r['id'] for r in nav]
 assert len(nav_ids)==len(set(nav_ids))
 mapping=idx.get('passageParts')
 if mapping is None:
  # Preserved pre-sharding index lacks passageParts. Its ordered per-part
  # counts match navigation; verify every loaded shard against that slice.
  mapping=[i for i,part in enumerate(parts) for _ in range(part['count'])]
 assert len(mapping)==len(nav_ids) and all(isinstance(i,int) and 0<=i<len(parts) for i in mapping)
 lookup=dict(zip(nav_ids,mapping))
 assert ids<=lookup.keys(),('Missing native index records',sorted(ids-lookup.keys()))
 wanted={lookup[id] for id in ids};found=set();files=0
 indexed_rows={i:[] for i in wanted}
 for id,i in zip(nav_ids,mapping):
  if i in wanted:indexed_rows[i].append(id)
 for i in sorted(wanted):
  f=parts[i];name=f['file'];p=next((d/name for d in dirs if (d/name).exists()),None)
  assert p is not None,('Missing exact native shard',name)
  b=p.read_bytes();expected=name.removeprefix('verses-').removesuffix('.json.gz')
  assert hashlib.sha256(b).hexdigest()==expected,(p,'SHA mismatch')
  rows=json.loads(gzip.decompress(b));files+=1
  assert [v['id'] for v in rows]==indexed_rows[i],('Native shard index mismatch',name)
  found.update(v['id'] for v in rows if v['id'] in ids)
 assert found==ids,('Missing exact native records',sorted(ids-found))
 print(json.dumps(dict(sites=len(sites),journeys=len(journeys),stops=sum(len(j['stops']) for j in journeys.values()),sources=len(sources),primaryPoints=primary,candidatePoints=alternatives,linkOccurrences=total_occurrences,uniqueNative=len(ids),authenticatedShardsRead=files),indent=2))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('data',type=Path);p.add_argument('index',type=Path);p.add_argument('dirs',type=Path,nargs='+');a=p.parse_args();verify(get_data(a.data),a.index,a.dirs)
