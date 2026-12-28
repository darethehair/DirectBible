"""Original, schematic Joshua display partition. Retains v88 anchors/envelopes as evidence,
never copies atlas artwork. Only overlap cells get reassigned; unclaimed areas stay blank.
"""
from pathlib import Path
import json,math,itertools,collections,argparse
from shapely.geometry import Polygon,LineString,MultiPoint,Point,box,MultiPolygon
from shapely.ops import unary_union,polygonize,transform
from shapely import voronoi_polygons,set_precision
D=Path(__file__).resolve().parent;cli=argparse.ArgumentParser();cli.add_argument('--input',type=Path,default=D/'territories-old.json');cli.add_argument('--output',type=Path,default=D/'territories.json');args=cli.parse_args();old=json.loads(args.input.read_text());RS={r['id']:r for r in old['regions']}
X=111.195*math.cos(math.radians(32));Y=111.195
def xy(pt):return ((pt[0]-35)*X,(pt[1]-32)*Y)
def ll(pt):return [round(pt[0]/X+35,7),round(pt[1]/Y+32,7)]
def poly(r):return Polygon([xy(p) for p in r['ring']])
P={k:poly(r) for k,r in RS.items() if k!='simeon'}
U=unary_union(list(P.values()))
# Ordered west-to-east approximations along jointly named boundary landmarks.
# These are line connections around named places, not a precise path from archaeology.
# Outer extensions are constant latitude only for clipping overlapping old footprints.
traces=[
 ('judah','benjamin',['Kiriath-jearim','Nephtoah','En-rogel','Beth-hoglah'],'Joshua 15:5–11; 18:15–19','south','north'),
 ('benjamin','ephraim',['Beth-horon','Bethel 1','Jericho 1'],'Joshua 16:1–3; 18:12–14','south','north'),
 ('ephraim','manasseh-west',['Kanah 1','Tappuah 1'],'Joshua 16:8–9; 17:8–10','south','north'),
]
pairs={}
for s,n,anchors,refs,_,_ in traces:
 pts=[]
 for name in anchors:
  found=[a for a in RS[s]['anchors']+RS[n]['anchors'] if a['name']==name];assert found,name
  pts.append(xy(found[0]['point']))
 pts.sort()
 limits=U.bounds
 pts=[(limits[0]-10,pts[0][1]),*pts,(limits[2]+10,pts[-1][1])]
 pairs[(s,n)]=(pts,refs,anchors)
def side(pts,x,y):
 for a,b in zip(pts,pts[1:]):
  if x<=b[0]:
   z=a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);return y>=z
 return y>=pts[-1][1]
# Shared boundary anchors must not count as owned interior settlements.
# Manasseh's specially allotted cities in Issachar/Asher (Josh 17:11) are point
# evidence, not proof of continuous Manasseh territory encompassing all of them.
enclaveNames={'Beth-shan','Ibleam','Dor','En-dor','Taanach','Megiddo'}
ownership=collections.defaultdict(set)
for k,r in RS.items():
 if k=='simeon':continue
 for a in r['anchors']:ownership[a['ancientId']].add(k)
seeds=collections.defaultdict(list);unique={}
for k,r in RS.items():
 if k=='simeon':continue
 for a in r['anchors']:
  if len(ownership[a['ancientId']])>1 or (k=='manasseh-west' and a['name'] in enclaveNames):continue
  v=xy(a['point'])
  if v not in unique:unique[v]=k;seeds[k].append(Point(v))
# Manasseh west has few/no exclusive anchors after excluding special towns;
# its boundary anchors and representative midpoint supply geometric support,
# explicitly derived, never represented as new historical sites.
for k in P:
 if not seeds[k]:
  rp=P[k].representative_point();v=(rp.x,rp.y);unique[v]=k;seeds[k].append(rp)
# Partition the arrangement of old outlines, inferred source-supported divider
# traces and Voronoi interfaces, then select one claimant per overlapping cell.
bounding=box(*U.bounds).buffer(30).envelope
diagrams=voronoi_polygons(MultiPoint(list(unique)),extend_to=bounding,ordered=True)
lines=[p.boundary for p in P.values()]+[g.boundary for g in diagrams.geoms]+[LineString(pts) for pts,_,_ in pairs.values()]
arr=list(polygonize(unary_union(lines)))
allocated=collections.defaultdict(list)
for cell in arr:
 if cell.area<1e-10:continue
 rp=cell.representative_point()
 choices=[k for k,p in P.items() if p.covers(rp)]
 if not choices:continue
 if len(choices)>1:
  preferences={k:0 for k in choices}
  for (south,north),(pts,_,_) in pairs.items():
   if south in choices and north in choices:
    preferences[north if side(pts,rp.x,rp.y) else south]+=1
    preferences[south if side(pts,rp.x,rp.y) else north]-=1
  # Nearest source interior anchor, constrained to the original regions
  # actually covering this overlap, breaks ambiguous ties.
  k=min(choices,key=lambda k:(-preferences[k],min(rp.distance(pt) for pt in seeds[k]),k))
 else:k=choices[0]
 allocated[k].append(cell)
Q={k:unary_union(parts).buffer(0) for k,parts in allocated.items()}
# Merge tiny orphan overlap fragments into the largest touching region that
# also covered the fragment in the original envelope. This preserves all
# coverage while avoiding isolated slivers, without claiming enclaves as land.
def parts(g):return [g] if g.geom_type=='Polygon' else [p for p in g.geoms if p.geom_type=='Polygon']
for k in list(Q):
 for p in sorted(parts(Q[k]),key=lambda p:p.area):
  if p.area>=7 or len(parts(Q[k]))==1:continue
  options=[(p.boundary.intersection(g.boundary).length,n) for n,g in Q.items() if n!=k and P[n].buffer(1e-8).covers(p)]
  if options and max(options)[0]>0:
   _,n=max(options);Q[k]=Q[k].difference(p);Q[n]=Q[n].union(p)
# Shared borders are approximate; numerical precision 0.001 km before final packing.
Q={k:set_precision(g,0.001) for k,g in Q.items()}
assert len(Q)==12 and all(g.is_valid and not g.is_empty for g in Q.values())
assert max(a.intersection(b).area for a,b in itertools.combinations(Q.values(),2))<0.015
assert U.symmetric_difference(unary_union(list(Q.values()))).area<0.8
Q['simeon']=set_precision(poly(RS['simeon']).intersection(Q['judah']),0.001)
assert Q['simeon'].area>0.95*poly(RS['simeon']).area and Q['simeon'].difference(Q['judah']).area<0.001
data=old
data['schema']=2
data['scope']='Joshua 13–21: adjoining schematic tribal allotment areas over existing relief. Shared outlines are approximate, not surveyed borders or proof of occupation. Dashed boundaries mark uncertainty; blank areas are not assigned on this map. Simeon is within Judah; separately assigned towns are point symbols, not claims over surrounding land.'
data['partitionMethod']={'input':'v0.3.88 buffered anchor envelopes, preserved as evidenceEnvelope','procedure':'Original footprints only; explicit source-based shared traces where both envelopes overlap, otherwise nearest distinct anchor among eligible overlapping envelopes; no new territories beyond union; tiny orphan fragments merged only where eligible; Simeon retained within Judah. Derived display shape is not proof of actual occupation.','traces':[{'south':s,'north':n,'anchors':names,'scripture':refs,'points':[ll(v) for v in pts[1:-1]]} for (s,n),(pts,refs,names) in pairs.items()],'unmappedPolicy':'Do not fill areas outside input envelopes.'}
for r in data['regions']:
 k=r['id'];g=Q[k];rp=max(parts(g),key=lambda p:p.area).representative_point()
 r['evidenceEnvelope']=r.pop('ring')
 r['geometryType']='nested-allotment' if k=='simeon' else 'schematic-adjoining-allotment'
 r['displayPolygons']=[[[ll(x) for x in p.exterior.coords],*[[ll(x) for x in hole.coords] for hole in p.interiors]] for p in sorted(parts(g),key=lambda p:-p.area)]
 r['labelPoint']=ll((rp.x,rp.y));r['schematicAreaKm2']=round(g.area,2)
 r['description']=r['description'].replace('envelope','area')
 if k=='manasseh-west':r['description']='North of Ephraim; the towns named in Issachar and Asher (Joshua 17:11–13) are separately plotted as points, not a broad overlapping territory.'
# Explicitly identified town assignments. Use existing sourced coordinates,
# but don't treat inferred region placement as proof of city locations.
enclaves=[]
for name in sorted(enclaveNames):
 a=next(a for a in RS['manasseh-west']['anchors'] if a['name']==name)
 enclaves.append({'id':'enclave-'+a['ancientId'],'name':name,'point':a['point'],'tribe':'Manasseh (west)','region':'manasseh-west','host':'Issachar / Asher (collective biblical description; exact assignment of host uncertain)','refs':{'mt':['mt/wlc/Josh/17/11'],'lxx':['lxx/swete/Josh/17/11']},'source':a['source'],'description':'MT Joshua 17:11 names this town among Manasseh’s assignments in Issachar and Asher. The nearby territorial polygon is schematic; no enclave boundary or occupation is asserted. LXX is a contextual comparison, not automatic identity.','coordinateBasis':a['coordinateBasis']})
a=next(a for a in RS['ephraim']['anchors'] if a['name']=='Tappuah 1')
enclaves.append({'id':'enclave-'+a['ancientId'],'name':'Tappuah','point':a['point'],'tribe':'Ephraim','region':'ephraim','host':'Manasseh hinterland (boundary town)','refs':{'mt':['mt/wlc/Josh/17/8','mt/wlc/Josh/16/9'],'lxx':['lxx/swete/Josh/17/8','lxx/swete/Josh/16/9']},'source':a['source'],'description':'Joshua 17:8 distinguishes the town allotted to Ephraim from the surrounding Manasseh land. Point only; no invented enclave boundary.','coordinateBasis':a['coordinateBasis']})
data['enclaves']=enclaves
# shared boundary paths from final topology (tiny segments below 0.3km withheld).
def linesof(g):
 if g.geom_type=='LineString':return [g]
 if hasattr(g,'geoms'):return [l for p in g.geoms for l in linesof(p)]
 return []
data['sharedBoundaries']=[{'regions':[a,b],'segments':[[ll(x) for x in l.coords] for l in linesof(Q[a].boundary.intersection(Q[b].boundary)) if l.length>=0.3]} for a,b in itertools.combinations(P,2) if Q[a].boundary.intersection(Q[b].boundary).length>0.3]
args.output.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
print('Regions:',[(k,round(g.area),len(parts(g))) for k,g in Q.items()])
print('Overlap area (excl Simeon)',sum(a.intersection(b).area for a,b in itertools.combinations([g for k,g in Q.items() if k!='simeon'],2)))
print('Footprint symmetric difference km2',U.symmetric_difference(unary_union([g for k,g in Q.items() if k!='simeon'])).area)
print('Enclaves',len(enclaves),'shared boundaries',len(data['sharedBoundaries']))
