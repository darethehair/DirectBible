"""Create isolated, rights-gated unified offline prototype from exact staged public bytes."""
import sys,pathlib,json,re,hashlib,subprocess,shutil
src=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]).resolve();work=pathlib.Path(__file__).resolve().parent
if out.exists():raise SystemExit("Choose new isolated directory")
out.mkdir()
for child in src.iterdir():
 if child.name in ('index.html','nt','ot'):continue
 (out/child.name).symlink_to(child)
for sub,mod in [('nt','app.js'),('ot','offline.js')]:
 (out/sub).mkdir()
 for p in (src/sub).iterdir():
  if p.name==mod:shutil.copyfile(p,out/sub/mod)
  else:(out/sub/p.name).symlink_to(p)
root=(src/'index.html').read_text()
anchor='<title>DirectBible</title>'
assert root.count(anchor)==1
root=root.replace(anchor,anchor+'\n<link rel="manifest" href="manifest.webmanifest">\n<script>window.directBibleUnifiedOffline=true;</script>\n<script src="root-offline-core.js" defer></script>',1)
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
for p in ('index.html','manifest.webmanifest','root-offline-core.js','root-recorded-offline.mjs','credits.html','epub.mjs','fonts/NotoSansPhoenician-Regular.ttf','fonts/OFL.txt','stream-service.mjs'):add(p,'App & fonts')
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
pins=json.loads((src/'isaiah-scroll/image-sha256.json').read_text())
assert len(pins)==1335
for path,pin in sorted(pins.items()):
 assert re.fullmatch(r'verse-images/\d{2}-\d{2,3}-c\d{2}\.webp',path),path
 key='isaiah-scroll/'+path;add(key,'Cleared Scroll photographs')
 assert files[key]['sha256']==pin,key
 files[key]['optional']=True
version=re.search(r'<meta name="directbible-version" content="([^"]+)"',root)[1]
inventory={"version":version,"bytes":sum(f['bytes'] for f in files.values() if not f.get('optional')),"files":sorted(files.values(),key=lambda f:f['path'])}
b=(json.dumps(inventory,separators=(',',':'),ensure_ascii=False)+'\n').encode();(out/'offline-inventory.json').write_bytes(b)
pin=hashlib.sha256(b).hexdigest();(out/'sw.js').write_text((work/'root-sw-core-template.js').read_text().replace('__INVENTORY_PIN__',pin).replace('__VERSION__',version))
print(len(files),inventory['bytes'],pin)
for cat in sorted(set(f['category'] for f in files.values())):print(cat,len([f for f in files.values() if f['category']==cat]),sum(f['bytes'] for f in files.values() if f['category']==cat))
