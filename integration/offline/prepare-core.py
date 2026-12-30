"""Create isolated, rights-gated unified offline prototype from exact staged public bytes."""
import sys,pathlib,json,re,hashlib,subprocess,shutil
src=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]).resolve();work=pathlib.Path(__file__).resolve().parent
if out.exists():raise SystemExit("Choose new isolated directory")
# Keep optional-photo selection fail-closed in the existing bounded staging path.
subprocess.run(['node',str(work/'papyrus-photos-worker.test.mjs')],check=True)
out.mkdir()
for child in src.iterdir():
 if child.name in ('index.html','nt','ot'):continue
 (out/child.name).symlink_to(child)
for sub,mod in [('nt','app.js'),('ot','offline.js')]:
 (out/sub).mkdir()
 for p in (src/sub).iterdir():
  if p.name==mod:shutil.copyfile(p,out/sub/mod)
  else:(out/sub/p.name).symlink_to(p)
# Isolate the two existing speech worker files and preserve every other native byte.
for sub,filename in [('nt/streaming-lab/assets','worker-CQgztgCF.js'),('nt/pronunciation-lab','engine.js')]:
 parts=sub.split('/')
 for i in range(2,len(parts)+1):
  rel='/'.join(parts[:i]);dest=out/rel
  if dest.is_symlink():
   dest.unlink();dest.mkdir()
   for child in (src/rel).iterdir():(dest/child.name).symlink_to(child)
 dest=out/sub/filename
 assert dest.is_symlink();dest.unlink();shutil.copyfile(src/sub/filename,dest)
subprocess.run([sys.executable,str(work/'patch-model-workers.py'),str(out)],check=True)
# Require exactly the same remotely pinned model inventory in downloader and workers.
model_source=(work/'root-model-files.mjs').read_text()
embedded=re.search(r'^const pins=(\{.*?\});\nconst POCKET=',model_source,re.M|re.S)
assert embedded and json.loads(embedded[1])==json.loads((work/'required-assets.json').read_text()),'Model metadata pins disagree'
for filename in ('root-model-files.mjs','root-model-ui.mjs'):shutil.copyfile(work/filename,out/filename)
root=(src/'index.html').read_text()
anchor='<title>DirectBible</title>'
assert root.count(anchor)==1
root=root.replace(anchor,anchor+'\n<link rel="manifest" href="manifest.webmanifest">\n<script>window.directBibleUnifiedOffline=true;</script>\n<script src="root-offline-core.js" defer></script>',1)
(out/'index.html').write_text(root)
# Additional post-editorial speech-only stage. Copy symlinked paths into
# the private preview first: no change to the exact verified source baseline.
for rel in ('nt/gui-lab',):
 dest=out/rel
 if dest.is_symlink():
  dest.unlink();dest.mkdir()
  for child in (src/rel).iterdir():(dest/child.name).symlink_to(child)
for rel in ('nt/audio-player.js','nt/live-greek.mjs','nt/gui-lab/player.generated.js','nt/nt-stream-adapter.js','nt/sw.js'):
 dest=out/rel
 assert dest.is_symlink(),rel
 dest.unlink();shutil.copyfile(src/rel,dest)
from importlib.util import spec_from_file_location,module_from_spec
spec=spec_from_file_location('stage_pronunciation',work.parent/'stage-pronunciation.py')
pron=module_from_spec(spec);spec.loader.exec_module(pron);pron.stage(out,work.parent)
# Add shared search only in the final native stage; legacy raw inputs remain intact.
for rel,old,new,expected in [('nt/reader-lab.html','DGT English word','Direct English word',1),('nt/index.html','DGT English word','Direct English word',1),('nt/concordance.js','DGT English','Direct English',3)]:
 dest=out/rel
 assert dest.is_symlink(),rel
 text=(src/rel).read_text()
 assert text.count(old)==expected,(rel,text.count(old))
 dest.unlink();text=text.replace(old,new)
 if rel.endswith('.html'):
  assert text.count('The English DGT text')==1
  text=text.replace('The English DGT text','The Direct English text')
 dest.write_text(text)
for name in ('word-search-core.mjs','word-search-worker.mjs','word-search-ui.mjs'):
 shutil.copyfile(work/name,out/name)
subprocess.run([sys.executable,str(work/'build-word-search.py'),str(src),str(out/'word-search')],check=True)
root=(out/'index.html').read_text()
search_anchor='<script src="root-offline-core.js" defer></script>'
assert root.count(search_anchor)==1
root=root.replace(search_anchor,search_anchor+'\n<script type="module" src="word-search-ui.mjs"></script>',1)
# Chart word-search buttons use the same dialog when available. The native
# fallback still runs in the pre-stage/standalone reader and is unchanged.
anchor='async function searchNative(tr,query,mode){'
assert root.count(anchor)==1
root=root.replace(anchor,anchor+"\n if(window.dbOpenWordSearch){const kind=({english:'direct',greek:'original',roman:'transliteration',lexical:'identity',lemma:'identity',auto:'all'})[mode]||mode;window.dbOpenWordSearch(query,kind,tr);return;}",1)
(out/'index.html').write_text(root)

nt=out/'nt/app.js';s=nt.read_text();old="if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');";assert s.count(old)==1
nt.write_text(s.replace(old,"if('serviceWorker'in navigator&&!(()=>{try{return parent!==window&&parent.location.origin===location.origin&&parent.directBibleUnifiedOffline}catch{return false}})())navigator.serviceWorker.register('sw.js');"))
ot=out/'ot/offline.js';s=ot.read_text();anchor="if(!status||!('serviceWorker' in navigator))return;";assert s.count(anchor)==1
ot.write_text(s.replace(anchor,anchor+"\n if((()=>{try{return parent!==window&&parent.location.origin===location.origin&&parent.directBibleUnifiedOffline}catch{return false}})()){status.textContent='Offline readiness is managed by DirectBible';return;}"))
shutil.copyfile(work/'root-offline-core.js',out/'root-offline-core.js')
shutil.copyfile(work/'root-recorded-offline.mjs',out/'root-recorded-offline.mjs')
manifest={"id":"./","name":"DirectBible","short_name":"DirectBible","start_url":"./","scope":"./","display":"standalone","background_color":"#f5f2e9","theme_color":"#2d6650","icons":[{"src":"nt/icons/icon.svg","sizes":"any","type":"image/svg+xml","purpose":"any"}]}
(out/'manifest.webmanifest').write_text(json.dumps(manifest,separators=(',',':'))+'\n')
ntassets=json.loads(subprocess.check_output(['node','-e',"""const fs=require('fs'),vm=require('vm');const s=fs.readFileSync(process.argv[1],'utf8').split("self.addEventListener")[0];console.log(JSON.stringify(vm.runInNewContext(s+';ASSETS')));""",str(src/'nt/sw.js')]))
files={}
def add(path,cat):
 path=path.split('?')[0]
 if path.endswith('/') or path=='.':path=path.rstrip('/')+'/index.html'
 if path.startswith('./'):path=path[2:]
 f=out/path
 if not f.is_file():raise SystemExit("Missing offline asset "+path)
 if path in files:return
 b=f.read_bytes();files[path]={"path":path,"category":cat,"bytes":len(b),"sha256":hashlib.sha256(b).hexdigest()}
for p in ('index.html','manifest.webmanifest','root-offline-core.js','root-recorded-offline.mjs','credits.html','epub.mjs','fonts/NotoSansPhoenician-Regular.ttf','fonts/OFL.txt','fonts/POxy2162-Theoroi.woff2','fonts/DirectBible-ManuscriptGreek.ttf','fonts/OpenGreek-LICENSE.txt','fonts/DirectBible-AtkinsonHyperlegible-OFL.txt','fonts/DirectBible-AtkinsonHyperlegible.ttf','fonts/DirectBible-AtkinsonHyperlegible.woff2','fonts/DirectBible-EBGaramond-OFL.txt','fonts/DirectBible-EBGaramond.ttf','fonts/DirectBible-EBGaramond.woff2','fonts/DirectBible-Literata-OFL.txt','fonts/DirectBible-Literata.ttf','fonts/DirectBible-Literata.woff2','stream-service.mjs','word-search-core.mjs','word-search-worker.mjs','word-search-ui.mjs','word-search/index.json'):add(p,'App & fonts')
for p in sorted((out/'word-search').glob('*.json.gz')):add('word-search/'+p.name,'Whole-Bible search index')
for p in ntassets:
 if re.fullmatch(r'data/[^/]+/\d+\.json',p):p+='.gz'
 if p=='./':p='index.html'
 cat='NT text' if re.fullmatch(r'data/[^/]+/\d+\.json\.gz',p) or p in ['data/books.json','scripture-index.json'] else 'Study metadata' if p.startswith('data/') or p in ['nt-lexicon.json','textual-variants.js'] else 'Search & concordance' if p.startswith('concordance') else 'Charts, maps & plans' if p.startswith(('geography/','timeline/','chronology/','reading-','chronology.js','gui-lab/statistics')) else 'App & fonts'
 add('nt/'+p,cat)
for p in ('nt/nt-stream-adapter.js','nt/proper-names.json','nt/geography/generated/nt-index.json','nt/geography/generated/context.json'):add(p,'Charts, maps & plans' if 'geography/' in p else 'Study metadata' if 'proper-names' in p else 'App & fonts')
otworker=(src/'ot/sw.js').read_text();data=json.loads(re.search(r'const DATA_FILES=(\[.*?\]);',otworker).group(1))
for p in data:add('ot/'+p,'MT & LXX text')
static=re.search(r'const CORE=\[(.*?)\.\.\.DATA_FILES,(.*?)\]\.map',otworker).groups()
for p in re.findall(r"'([^']+)'",''.join(static)):add('ot/'+p,'Study metadata' if 'lexicon' in p and p.endswith('.json') else 'App & fonts')
for p in (src/'isaiah-scroll').glob('*.json'):add('isaiah-scroll/'+p.name,'Scroll text')
add('isaiah-scroll/reader.mjs','Scroll text')
for p in (src/'isaiah-scroll/chapters').glob('*.json'):add('isaiah-scroll/chapters/'+p.name,'Scroll text')
# Independent DSS witness packages; the small verified catalog and control modules are part of the shared app so a native-only offline reader can report unavailable witness text rather than silently substitute it.
dss=src/'dss'
dss_index=json.loads((dss/'data/index.json').read_text())
assert dss_index['draft'] is False and dss_index['reviewedNodes']==dss_index['draftNodes']>=26108
for name in ('reader.mjs','state.mjs','native-adapter.mjs','grouped-adapter.mjs','physical-view.mjs','book-catalog.mjs','catalog.json','source.json'):
 add('dss/'+name,'App & fonts')
add('dss/data/index.json','Dead Sea Scrolls text')
for row in sorted(dss_index['witnesses'].values(),key=lambda x:x['file']):
 path=row['file'];assert re.fullmatch('[0-9a-f]+\.json(?:\.gz)?',path) and hashlib.sha256((dss/'data'/path).read_bytes()).hexdigest()==row['sha256']
 add('dss/data/'+path,'Dead Sea Scrolls text')
# Native-reference marker availability and catalogues are small shared app data.
for path in sorted((src/'ancient-witness').rglob('*')):
 if path.is_file():add(path.relative_to(src).as_posix(),'App & fonts')
papyrus=src/'papyrus'
papyrus_index=json.loads((papyrus/'data/index.json').read_text())
assert papyrus_index['schema']==1 and papyrus_index['witnesses']
for path in sorted(papyrus.iterdir()):
 if path.is_file():add(path.relative_to(src).as_posix(),'App & fonts')
add('papyrus/data/index.json','NT papyri text')
for row in sorted(papyrus_index['witnesses'].values(),key=lambda x:x['file']):
 path=row['file'];assert re.fullmatch(r'P[0-9]+\.json(?:\.gz)?',path) and hashlib.sha256((papyrus/'data'/path).read_bytes()).hexdigest()==row['sha256']
 add('papyrus/data/'+path,'NT papyri text')
# Photos are optional media only. The small validated manifest and viewer module
# travel with the shared app; no Scripture package pulls media implicitly.
from importlib.util import spec_from_file_location,module_from_spec
spec=spec_from_file_location('papyrus_photo_validation',work.parent/'papyrus-photo-validation.py')
photo_validator=module_from_spec(spec);spec.loader.exec_module(photo_validator)
photo_assets=photo_validator.validate(papyrus/'photos',work.parent/'papyrus-photo-admission.json',papyrus/'data')
if (papyrus/'photos/index.json').is_file():add('papyrus/photos/index.json','App & fonts')
for path,pin in sorted(photo_assets.items()):
 key='papyrus/photos/'+path;add(key,'Cleared NT papyri photographs')
 assert files[key]['sha256']==pin,key
 files[key]['optional']=True;files[key]['packages']=['papyrus-photos']
# Optional local runtime, separate from large externally licensed model files.
for p in ('root-model-files.mjs','root-model-ui.mjs'):add(p,'App & fonts')
runtime_groups={
 'English / Hebrew speech runtime':['nt/streaming-lab/index.html','nt/streaming-lab/coi.js']+['nt/streaming-lab/licenses/'+p.name for p in (src/'nt/streaming-lab/licenses').iterdir() if p.is_file()]+['nt/streaming-lab/assets/'+p.name for p in (src/'nt/streaming-lab/assets').iterdir() if p.is_file()]+['nt/streaming-lab/ort/'+p.name for p in (src/'nt/streaming-lab/ort').iterdir() if p.is_file()],
 'Greek speech runtime':['nt/pronunciation-lab/'+p for p in ('engine.js','pocket-core.mjs','phonemes.mjs','verses.mjs','audio-cache.mjs')]+['nt/pronunciation-lab/runtime/'+p.name for p in (src/'nt/pronunciation-lab/runtime').iterdir() if p.is_file()]}
for category,paths in runtime_groups.items():
 for rel in sorted(paths):
  if rel not in files:
   add(rel,category);files[rel]['optional']=True
pins=json.loads((src/'isaiah-scroll/image-sha256.json').read_text())
assert len(pins)==1335
for path,pin in sorted(pins.items()):
 assert re.fullmatch(r'verse-images/\d{2}-\d{2,3}-c\d{2}\.webp',path),path
 key='isaiah-scroll/'+path;add(key,'Cleared Scroll photographs')
 assert files[key]['sha256']==pin,key
 files[key]['optional']=True
version=re.search(r'<meta name="directbible-version" content="([^"]+)"',root)[1]
# Dependency closures are independent of user-facing category labels. Required
# boot scripts/fonts and per-book metadata remain inseparable from the reader;
# optional data-only resources are not fetched when the app is prepared.
def boot(f):
 return f['category']=='App & fonts' or (f['category'] in ('Charts, maps & plans','Search & concordance') and f['path'].endswith(('.js','.mjs')))
def nt_read(f):
 return boot(f) or f['path']=='nt/geography/generated/nt-index.json' or (f['path'].startswith('nt/') and f['category'] in ('NT text','Study metadata'))
def ot_read(f):
 return boot(f) or f['path'] in ('nt/geography/generated/context.json','nt/geography/generated/relief-etopo-v1.png') or (f['path'].startswith('ot/') and f['category'] in ('MT & LXX text','Study metadata'))
def searchpart(f):return f['category']=='Whole-Bible search index'
def ntpart(f):return searchpart(f) and f['path'].startswith('word-search/nt-')
def concordance(f):return nt_read(f) or f['path']=='nt/concordance-index.json'
def charts(f):return nt_read(f) or f['category']=='Charts, maps & plans'
def scroll(f):return ot_read(f) or f['category']=='Scroll text'
def dss(f):return ot_read(f) or f['category']=='Dead Sea Scrolls text'
def papyri(f):return nt_read(f) or f['category']=='NT papyri text'
definitions={
 'app':('App & fonts',boot),
 'nt-reading':('New Testament reading and study',nt_read),
 'nt-search':('NT concordance and search',concordance),
 'nt-charts':('NT local charts, maps & plans',charts),
 'whole-search':('Whole-Bible search index',lambda f:boot(f) or searchpart(f)),
 'ot-reading':('MT & LXX reading and study',ot_read),
 'scroll':('Great Isaiah Scroll text',scroll),
 'dss':('Dead Sea Scrolls text',dss),
 'papyri':('New Testament papyri text',papyri),
 'papyrus-photos':('Cleared NT papyri photographs (with app)',boot),
 'nt':('Complete New Testament package',lambda f:concordance(f) or charts(f) or ntpart(f) or papyri(f)),
 'ot':('Old Testament + Dead Sea Scrolls',lambda f:scroll(f) or dss(f) or (searchpart(f) and not ntpart(f))),
 'all':('Complete Bible text & study tools (photographs separate)',lambda f:True)
}
for f in files.values():
 if f.get('optional'):continue
 f['packages']=[key for key,(_,include) in definitions.items() if key!='all' and include(f)]
 assert 'nt' in f['packages'] or 'ot' in f['packages'], f['path']
packages={}
for key,(title,include) in definitions.items():
 members=[f for f in files.values() if (not f.get('optional') and (key=='all' or key in f['packages'])) or (key=='papyrus-photos' and f.get('optional') and key in f.get('packages',()))]
 packages[key]={'label':title,'total':len(members),'bytes':sum(f['bytes'] for f in members)}
inventory={'version':version,'bytes':packages['all']['bytes'],'packages':packages,'files':sorted(files.values(),key=lambda f:f['path'])}
b=(json.dumps(inventory,separators=(',',':'),ensure_ascii=False)+'\n').encode();(out/'offline-inventory.json').write_bytes(b)
pin=hashlib.sha256(b).hexdigest();(out/'sw.js').write_text((work/'root-sw-core-template.js').read_text().replace('__INVENTORY_PIN__',pin).replace('__VERSION__',version))
print(len(files),inventory['bytes'],pin)
for cat in sorted(set(f['category'] for f in files.values())):print(cat,len([f for f in files.values() if f['category']==cat]),sum(f['bytes'] for f in files.values() if f['category']==cat))
