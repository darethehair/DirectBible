"""Stage the DirectBible OT startup adapter without editing preserved inputs."""
from hashlib import sha256
from pathlib import Path
import sys

def replace(s,a,b):
    if s.count(a)!=1:
        raise ValueError("Expected a single OT startup anchor: "+a[:100])
    return s.replace(a,b,1)

def atomic(path, data):
    tmp=path.with_name(path.name+".ot-startup.tmp")
    tmp.write_bytes(data)
    tmp.replace(path)

def reader(s):
    def edit(a,b):
        nonlocal s
        s=replace(s,a,b)
    edit('import { loadReaderCorpus } from "./corpus.mjs";', '''import { loadReaderCorpus, readReaderIndex } from "./corpus.mjs";
window.directBibleReadOTIndex = readReaderIndex.bind(null);
let pickerOnly = location.hash === "#picker";''')
    edit('''import { syncManuscripts, syncLeningradPassage } from "./manuscript-engine/leningrad.mjs";
import { syncAlexandrinus, syncAlexandrinusPassage } from "./manuscript-engine/alexandrinus.mjs";''', '''const manuscriptModules = new Map(), manuscriptPending = new Map();
function readerManuscript(kind) {
    if (!manuscriptPending.has(kind)) {
        const pending=import(kind==='greek'?'./manuscript-engine/alexandrinus.mjs':'./manuscript-engine/leningrad.mjs')
            .then(module=>{manuscriptModules.set(kind,module);return module;})
            .finally(()=>manuscriptPending.delete(kind));
        manuscriptPending.set(kind,pending);
    }
    return manuscriptPending.get(kind);
}
const studyTickets = new Map(), passageTickets = new WeakMap();
function lazyStudy(kind,method,sections,enabled,refFor){
    const ticket={};
    studyTickets.set(kind,ticket);
    const old=document.getElementById('manuscript-unavailable-'+kind);
    old?.remove();
    const loaded=manuscriptModules.get(kind);
    if(loaded){loaded[method](sections,enabled,refFor);return;}
    if(!enabled||!sections.length)return;
    void readerManuscript(kind).then(module=>{
        if(studyTickets.get(kind)===ticket)module[method](sections.filter(n=>n.isConnected),enabled,refFor);
    }).catch(()=>{
        if(studyTickets.get(kind)!==ticket)return;
        const selector=kind==='greek'?'#show-alexandrinus':'#show-leningrad';
        const notice=document.createElement('small');
        notice.id='manuscript-unavailable-'+kind;
        notice.setAttribute('role','status');
        notice.textContent=' Manuscript unavailable. Scripture is available.';
        document.querySelector(selector)?.closest('label')?.append(notice);
    });
}
function lazyPassage(kind,method,root,refs,enabled){
    // The chapter/range presentation mounts its native slots synchronously.
    // Only viewer initialization is deferred, and stale slots cannot redraw.
    const ticket={};
    passageTickets.set(root,ticket);
    const loaded=manuscriptModules.get(kind);
    if(loaded){loaded[method](root,refs,enabled);return;}
    if(!enabled||!refs.length)return;
    void readerManuscript(kind).then(module=>{
        if(root.isConnected&&passageTickets.get(root)===ticket)module[method](root,refs,enabled);
    }).catch(()=>{
        if(root.isConnected&&passageTickets.get(root)===ticket)root.textContent='Manuscript unavailable. Scripture is available.';
    });
}
const syncAlexandrinus=(...args)=>lazyStudy('greek','syncAlexandrinus',...args);
const syncManuscripts=(...args)=>lazyStudy('hebrew','syncManuscripts',...args);
const syncAlexandrinusPassage=(...args)=>lazyPassage('greek','syncAlexandrinusPassage',...args);
const syncLeningradPassage=(...args)=>lazyPassage('hebrew','syncLeningradPassage',...args);''')
    edit('let cards=[], cardByVerse=new Map(), cardData=new WeakMap();','''let cards=[], cardByVerse=new Map(), cardData=new WeakMap(), cardOwner=new WeakMap(), emptyCard;
function readingCard(descriptor) {
    if (descriptor.node) return descriptor.node;
    const node=emptyCard.cloneNode(false), header=emptyCard.querySelector(".verse-header").cloneNode(true);
    Object.assign(node.dataset, descriptor.dataset);
    if(descriptor.id)node.id=descriptor.id;
    header.querySelector("h1").textContent=descriptor.title;
    node.append(header);
    cardData.set(node,cardData.get(descriptor));
    cardOwner.set(node,descriptor);
    return descriptor.node=node;
}
function removeReadingCard(node) {
    cardOwner.get(node).node=null;
    node.remove();
}''')
    # Keep a contiguous closing English punctuation token together with its
    # preceding linked word, without altering text, token IDs or event targets.
    edit('''        let cursor = 0;
        for (const item of items) {
            line.append(codepoints.slice(cursor, item.start).join(""), token(item));
            cursor = item.end;
        }''','''        let cursor = 0, precedingEnglishWord = null, punctuationGroup = null;
        const english = key === "literal" || key === "direct";
        if (english) line.style.textAlign = "left";
        for (const item of items) {
            const gap = codepoints.slice(cursor, item.start).join(""), node = token(item);
            if (english && node.nodeType === 1 && node.matches("button")) node.style.textAlign = "left";
            if (english && !gap && precedingEnglishWord && item.kind === "punctuation" && /^[,.;:!?…)»”’]+$/u.test(item.surface)) {
                if (!punctuationGroup) {
                    punctuationGroup = document.createElement("span");
                    punctuationGroup.className = "db-english-punctuation-join";
                    punctuationGroup.style.cssText = "display:inline-block;white-space:nowrap;max-width:100%;text-align:left";
                    line.insertBefore(punctuationGroup, precedingEnglishWord);
                    punctuationGroup.append(precedingEnglishWord);
                }
                punctuationGroup.append(node);
            } else {
                line.append(gap, node);
                precedingEnglishWord = english && item.kind !== "punctuation" && node.nodeType === 1 ? node : null;
                punctuationGroup = null;
            }
            cursor = item.end;
        }''')
    edit('    const emptyCard = template.cloneNode(true);','    emptyCard = template.cloneNode(true);')
    edit('''        const card = emptyCard.cloneNode(false);
        const header=emptyCard.querySelector(".verse-header").cloneNode(true);
        card.append(header);''','''        const card = {dataset:{},id:"",title:"",node:null};''')
    edit('        card.querySelector("h1").textContent = multiple','        card.title = multiple')
    edit('if(fixture && !byId.has(fixture.id)){const card=emptyCard.cloneNode(false);card.id="daniel-2-4";card.dataset.book="Daniel";card.dataset.chapter="2";card.dataset.verses="4";card.append(emptyCard.querySelector(".verse-header").cloneNode(true));card.querySelector("h1").textContent="Daniel 2:4";','if(fixture && !byId.has(fixture.id)){const card={id:"daniel-2-4",dataset:{book:"Daniel",chapter:"2",verses:"4"},title:"Daniel 2:4",node:null};')
    edit('''    const generation=++renderGeneration;
    const neededCards=view==="compact"?chapterCards():allCards().filter(matchesNavigation);
    const books=new Set(neededCards.flatMap(card=>{
        const {hebrew,greek}=cardData.get(card);
        return [...hebrew,...greek].filter(v=>!v.source_tokens).map(v=>v.id.split("/")[2]);
    }));''','''    const generation=++renderGeneration;
    if(pickerOnly){updateNavigationButtons();return;}
    const neededCards=view==="compact"?chapterCards():allCards().filter(matchesNavigation);
    const missing=new Set(neededCards.flatMap(card=>{
        const {hebrew,greek}=cardData.get(card);
        return [...hebrew,...greek].filter(v=>!v.source_tokens).map(v=>v.id);
    }));''')
    edit('    if(!books.size){','    if(!missing.size){')
    edit('    for(const card of root.querySelectorAll(".study-card")){card.remove();card.querySelector("main")?.remove();}','    for(const card of root.querySelectorAll(".study-card"))removeReadingCard(card);')
    edit('    loading.textContent="Loading "+[...books].map(b=>bookByCode.get(b)?.name||b).join(", ")+"…";','''    const books=new Set([...missing].map(id=>id.split("/")[2]));
    loading.textContent="Loading "+[...books].map(b=>bookByCode.get(b)?.name||b).join(", ")+"…";''')
    edit('        await readerData.loadBooks(books);','        await readerData.loadVerses([...missing],()=>generation===renderGeneration);')
    edit('''    const visible=allCards().filter(matchesNavigation);
    const root=document.querySelector("#passages");
    for(const card of root.querySelectorAll(".study-card"))if(!visible.includes(card)){card.remove();card.querySelector("main")?.remove();}''','''    const visible=allCards().filter(matchesNavigation).map(readingCard);
    const root=document.querySelector("#passages");
    const keep=new Set(visible);
    for(const card of root.querySelectorAll(".study-card"))if(!keep.has(card))removeReadingCard(card);''')
    edit('        card.hidden = !matchesNavigation(card);','        card.hidden = false;')
    edit("    const greekSections=visible.flatMap", """    if(visible.length||document.querySelector('#compact-prose p')){
        if(!window.directBibleFirstScripture){
            window.directBibleFirstScripture=true;
            window.dispatchEvent(new Event('directbible:first-scripture'));
        }
    }
    const greekSections=visible.flatMap""")
    edit('''    try { localStorage.setItem("dgt-ot-location"''','''    if(!pickerOnly)try { localStorage.setItem("dgt-ot-location"''')
    edit('    if(saved[3]==="range"&&typeof saved[4]==="string"){','    if(!pickerOnly&&saved[3]==="range"&&typeof saved[4]==="string"){')
    edit('  rangeIds=selected;rangeTitle=input;rangeTradition=tr;', '  pickerOnly=false;\n  rangeIds=selected;rangeTitle=input;rangeTradition=tr;')
    return s

def stage(root):
    ot=root/'ot'
    here=Path(__file__).resolve().parent
    code={
        'reader.mjs':reader((ot/'reader.mjs').read_text()).encode(),
        'corpus.mjs':(here/'ot-startup-corpus.mjs').read_bytes(),
        'offline.js':(here/'ot-startup-offline.js').read_bytes(),
    }
    worker=(ot/'sw.js').read_text()
    # Preserve the editorial content hash and incorporate all adapter bytes.
    revision=sha256(b'\0'.join([worker.encode(),*code.values()])).hexdigest()[:16]
    worker=replace(worker,"const CACHE=PREFIX+VERSION+'-reader-","const CACHE=PREFIX+VERSION+'-startup-"+revision+"-reader-")
    worker=replace(worker,"await cache.addAll(CORE.map(url=>new Request(url,{cache:'reload'})));await self.skipWaiting()","""for(let i=0;i<CORE.length;i+=4){
      await cache.addAll(CORE.slice(i,i+4).map(url=>new Request(url,{cache:'reload'})));
    }
    await self.skipWaiting()""")
    tag="self.addEventListener('message',event=>{if(event.data==='DGT_OT_ACTIVATE')event.waitUntil(self.skipWaiting());});"
    worker=replace(worker,tag,tag+'''
self.addEventListener('message',event=>{
 if(event.data!=='DGT_OT_CACHE_STATUS'||!event.ports[0])return;
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  const urls=new Set((await cache.keys()).map(req=>req.url));
  event.ports[0].postMessage(CORE.every(url=>urls.has(url)));
 })().catch(()=>event.ports[0].postMessage(false)));
});''')
    code['sw.js']=worker.encode()
    for name,data in code.items():atomic(ot/name,data)
    print("Staged OT passage startup adapter:",revision)

if __name__=="__main__":
    stage(Path(sys.argv[1]))
