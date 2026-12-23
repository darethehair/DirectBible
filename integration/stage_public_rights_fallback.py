"""Build the narrow proposed public scope without modifying preserved inputs."""
from hashlib import sha256
from pathlib import Path
import re
import shutil

CHANGES = (
 "ot/manuscript-engine/leningrad.mjs",
 "nt/geography/atlas.mjs",
 "nt/pronunciation-lab/index.html",
 "nt/pronunciation-lab/lab.mjs",
 "nt/pronunciation-lab/sw.js",
 "nt/streaming-lab/licenses/index.html",
)
EXCLUDED = ("nt/geography/generated/relief.png",)
NOTICES = {
 "COI-SERVICEWORKER-LICENSE.txt": "3ee2c88cec9f3036fd4b0cba94e94485bb8b4673be7b8e0f3b1496c5baff75cb",
 "HEB-TTS-NORMALIZER-LICENSE.txt": "d982cf50382bd705065d2916a80c9c0e1daefc0e7dcf69aa8f0ec2e94fbc979e",
}


def once(s, a, b):
    if s.count(a) != 1:
        raise ValueError("Rights adapter expected one anchor: " + a[:100])
    return s.replace(a,b)


NT_PRECACHE_RAW = "await cache.addAll(ASSETS);"
NT_PRECACHE_GZIP = r"await cache.addAll(ASSETS.map(path=>/^data\/[^/]+\/\d+\.json$/.test(path)?path+'.gz':path));"
NT_PRECACHE_FILTERED_RAW = NT_PRECACHE_RAW.replace("ASSETS", "ASSETS.filter(path=>path!==big)")
NT_PRECACHE_FILTERED_GZIP = NT_PRECACHE_GZIP.replace("ASSETS.map", "ASSETS.filter(path=>path!==big).map")


def patch_nt_precache(worker, concordance):
    """Handle only the exact raw and precompressed staging inputs."""
    matches=[(raw,filtered) for raw,filtered in (
        (NT_PRECACHE_RAW,NT_PRECACHE_FILTERED_RAW),
        (NT_PRECACHE_GZIP,NT_PRECACHE_FILTERED_GZIP),
    ) for _ in range(worker.count(raw))]
    if len(matches)!=1:
        raise ValueError("Expected exactly one known NT precache anchor (raw or gzip)")
    raw,filtered=matches[0]
    buffered=(
        "const big='concordance-index.json';const response=await fetch(big,{cache:'no-store'});"
        "if(!response.ok)throw new Error('NT concordance unavailable');"
        "const bytes=await response.arrayBuffer();"
        "const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');"
        f"if(hash!=='{concordance}')throw new Error('NT concordance integrity mismatch');"
        "await cache.put(big,new Response(bytes,{headers:{'Content-Type':'application/json'}}));"
    )
    # Use the canonical compressed install expression in the cache fingerprint
    # so the two supported assembly paths agree on the deployed cache identity.
    return once(worker,raw,buffered+filtered), (buffered+NT_PRECACHE_FILTERED_GZIP).encode()


def stage(root):
    root=Path(root)
    def edit(path, fn):
        p=root/path
        s=p.read_text(encoding="utf-8")
        updated=fn(s)
        if updated==s:
            raise ValueError("No effective rights change in "+path)
        t=p.with_suffix(p.suffix+".scope-tmp")
        t.write_text(updated,encoding="utf-8")
        t.replace(p)

    def leningrad(s):
        # Native page-location lookup remains. Never instantiate the image viewer.
        s=once(s,"import {page,result,createEngine,collectPassage} from './engine.mjs';\nimport {mountViewer,syncPassageViewer} from './viewer.mjs';",
               "import {page,result,collectPassage} from './engine.mjs';")
        anchor="const active=new Map();"
        if s.count(anchor)!=1:
            raise ValueError("Unexpected Leningrad viewer base")
        return s.split(anchor)[0]+'''
const active=new Map(), rangeTickets=new WeakMap();
function sourceLink(label,url){
 const a=document.createElement('a');a.textContent=label;a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;
}
function archived(url){
 try{const u=new URL(url);return u.protocol==='https:'&&(u.hostname==='archive.org'||(u.hostname==='iiif.archive.org'&&u.pathname.startsWith('/image/iiif/3/Leningrad_Codex_Color_Images%2F')))}catch{return false}
}
function showLinks(root,result){
 root.replaceChildren();
 const note=document.createElement('p');note.textContent='Leningrad Codex photographs open at the attributed source; no image is loaded here.';
 root.append(note);
 for(const page of new Map((result?.pages||[]).map(p=>[p.id,p])).values())if(archived(page.url)){
  const p=document.createElement('p');p.append(sourceLink('Leningrad folio '+page.id+' · source photograph',page.url));root.append(p);
 }
 for(const [label,url] of options.credits){
  const p=document.createElement('p');p.append(sourceLink(label,url));root.append(p);
 }
}
export function syncManuscripts(sections,enabled,refFor){
 const desired=new Set(enabled?sections:[]);
 for(const [section,state] of active)if(!desired.has(section)){state.root.remove();active.delete(section)}
 for(const section of desired){
  if(active.has(section))continue;
  const ref=refFor(section);if(!ref)continue;
  const root=document.createElement('div');root.className='ms-panel';root.dir='ltr';
  root.setAttribute('aria-label','Leningrad Codex source links');
  section.append(root);const state={root};active.set(section,state);showLinks(root);
  lookup(ref).then(r=>{if(active.get(section)===state)showLinks(root,r)}).catch(()=>{});
 }
}
export function syncLeningradPassage(root,refs,enabled){
 const key=enabled?JSON.stringify(refs):null;
 if(rangeTickets.get(root)?.key===key)return;
 const ticket={key};rangeTickets.set(root,ticket);
 root.replaceChildren();root.hidden=!enabled;if(!enabled)return;
 showLinks(root);
 if(!refs.length||refs.length>50)return;
 collectPassage(refs,lookup).then(r=>{if(rangeTickets.get(root)===ticket)showLinks(root,r)}).catch(()=>{});
}
'''
    edit("ot/manuscript-engine/leningrad.mjs",leningrad)
    edit("nt/geography/atlas.mjs",lambda s: once(s,"  wideRelief.setAttribute('href','./generated/relief.png');","  // No packaged regional raster; basemap below and live tiles remain available."))
    (root/EXCLUDED[0]).unlink()

    def lab_html(s):
        v,n=re.subn(r'<option value="(?:mms|greek|hebrew)">[^<]+</option>',"",s)
        if n!=3:raise ValueError("Unexpected experimental model selector")
        return once(v,"Compare Greek PocketTTS, Piper Hebrew and earlier experimental voices. Everything is synthesized on your device.",
                    "Compare Greek PocketTTS, English Kokoro, and Rapunzelina Piper Greek medium. Other experimental models are paused in this public package. Everything is synthesized on your device.")
    edit("nt/pronunciation-lab/index.html",lab_html)

    def lab_script(s):
        v,n=re.subn(r"^ (?:mms|greek|hebrew):\{[^\n]*\},?\n","",s,flags=re.M)
        if n!=3:raise ValueError("Unexpected experimental model config")
        v=once(v,"6249c8a/el/", "6249c8a9178e606f0de19227d5426e5dfaf9fc9e/el/")
        v=once(v,"dgt-pronunciation-piper-greek-medium-v1","dgt-pronunciation-piper-greek-medium-6249c8a")
        # Retain the provider constant used by the one reviewed Piper voice.
        if v.count("const PIPER=")!=1:raise ValueError("Expected one pinned Piper provider")
        return once(v,"function engine(){return engines[$('engine').value]}","function engine(){return Object.hasOwn(engines,$('engine').value)?engines[$('engine').value]:engines.pocket}")
    edit("nt/pronunciation-lab/lab.mjs",lab_script)
    edit("nt/pronunciation-lab/sw.js",lambda s: once(s,"dgt-pronunciation-shell-v12","dgt-pronunciation-shell-v13"))

    notice=root/"nt/streaming-lab/licenses"
    for name,h in NOTICES.items():
        source=Path(__file__).with_name("public-notices")/name
        if sha256(source.read_bytes()).hexdigest()!=h:
            raise ValueError("Unexpected recovered license bytes: "+name)
        shutil.copyfile(source,notice/name)
    edit("nt/streaming-lab/licenses/index.html",
         lambda s: once(s,"<h1>Third-party runtime licenses</h1>",
            '<h1>Third-party runtime licenses</h1><p><a href="COI-SERVICEWORKER-LICENSE.txt">COI service worker (MIT notice)</a> · <a href="HEB-TTS-NORMALIZER-LICENSE.txt">Hebrew text normalizer (MIT notice)</a></p>'))
    # Reader worker caches old script and map content. Rotate its existing AIDBT
    # hash without introducing a suffix the existing cleanup would ignore.
    def rotate(s):
        v=once(s,",'geography/generated/relief.png'","")
        # Chromium can download this large index yet reject streaming it into
        # Cache Storage. Buffer only this one pinned file, verify decoded bytes,
        # and expose the next worker only after every required asset is cached.
        concordance=sha256((root/"nt/concordance-index.json").read_bytes()).hexdigest()
        v,install_fingerprint=patch_nt_precache(v,concordance)
        digest=sha256(b"\0".join([(root/p).read_bytes() for p in CHANGES if p.startswith("nt/")]+[install_fingerprint])).hexdigest()[:16]
        v,n=re.subn(r"(const CACHE='dgtbible-v\d+-aidbt-)[0-9a-f]{16}",lambda m:m[1]+digest,v)
        if n!=1:raise ValueError("Unexpected NT public cache identity")
        return v
    edit("nt/sw.js",rotate)
    from stage_offline_terrain import stage as stage_offline_terrain
    stage_offline_terrain(root)
