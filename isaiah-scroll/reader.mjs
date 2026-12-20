/* Great Isaiah Scroll supplementary witness. Loaded only by the unified reader. */
const base = new URL('./', import.meta.url);
const chapterCache = new Map();
let observer;
const mounted = new Map();
const imagePrefix = 'verse-images/';
export function isaiahKey(id) {
    const match = /^mt\/wlc\/Isa\/(\d+)\/(\d+)$/.exec(id || '');
    return match ? [Number(match[1]), Number(match[2])] : null;
}
export async function loadIsaiahChapter(chapter, fetcher = fetch) {
    if (!Number.isInteger(chapter) || chapter < 1 || chapter > 66) return {};
    if (!chapterCache.has(chapter)) {
        chapterCache.set(chapter, (async () => {
            const response = await fetcher(new URL('chapters/'+chapter+'.json', base));
            if (!response.ok) throw Error('Isaiah index unavailable: '+response.status);
            return response.json();
        })().catch(error => { chapterCache.delete(chapter); throw error; }));
    }
    return chapterCache.get(chapter);
}
function el(tag, text) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    return node;
}
function addWitness(root, row) {
    const box=el('div');box.className='db-isaiah-witness';
    box.append(el('h4','1QIsaᵃ · Direct English'));
    const english=el('p'), hebrew=el('p'), gloss=el('p'), meta=row.alignment.source;
    const nativeNodes=new Map(), englishNodes=new Map();
    hebrew.dir='rtl';hebrew.lang='he';hebrew.className='db-isaiah-hebrew';
    gloss.className='db-isaiah-gloss';gloss.setAttribute('role','status');
    function activate(ids) {
        for (const e of box.querySelectorAll('.db-isaiah-active')) e.classList.remove('db-isaiah-active');
        const entries=[];
        for (const id of new Set(ids)) {
            const native=nativeNodes.get(id);
            native?.classList.add('db-isaiah-active');
            for (const e of englishNodes.get(id)??[]) e.classList.add('db-isaiah-active');
            const m=meta[id];
            if(m?.lemma) entries.push([native?.textContent,m.lemma,m.grammar,m.note].filter(Boolean).join(' · '));
        }
        gloss.textContent=entries.join(' | ');
    }
    const link=(button,ids)=>{
        button.type='button';button.className='db-isaiah-word';
        button.onpointerenter=button.onfocus=button.onclick=()=>activate(ids);
    };
    for (const span of row.alignment.spans) {
        if (!span.tokens.length) {english.append(document.createTextNode(span.text));continue;}
        const button=el('button',span.text);link(button,span.tokens);english.append(button);
        for (const id of span.tokens) {
            if(!englishNodes.has(id)) englishNodes.set(id,[]);
            englishNodes.get(id).push(button);
        }
    }
    for (const token of row.tokens) {
        const item=meta[token.id];
        const label=token.marked;
        const linked=item?.status!=='transcription-punctuation';
        const node=el(linked?'button':'span',label);
        if(linked){link(node,[token.id]);node.setAttribute('aria-label',[label,item.lemma,item.grammar].filter(Boolean).join(', '));}
        nativeNodes.set(token.id,node);hebrew.append(node,document.createTextNode(token.after));
    }
    const notes=el('details');notes.append(el('summary','Translation notes and manuscript marks'),el('p',row.reviewNote),el('p','Square brackets mark restored text; # and ? mark uncertainty. Insertions, deletions and corrections retain the pinned transcription marks.'));
    box.append(english,hebrew,gloss,notes);
    root.append(box);
}
function external(label,href) {
    const a=el('a',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;
}
export async function renderIsaiah(root,id,options) {
    const key=isaiahKey(id);
    if (!key) return;
    const [chapter,verse]=key;
    root.replaceChildren(el('p','Loading Great Isaiah Scroll…'));
    try {
        const data=await loadIsaiahChapter(chapter);
        if (!root.isConnected) return;
        root.replaceChildren(el('h3','Great Isaiah Scroll · Isaiah '+chapter+':'+verse));
        const record=data[String(verse)];
        if (!record) {root.append(el('p','No indexed Great Isaiah Scroll entry for this verse. The MT and Swete texts are unchanged.'));return;}
        if (options.text) {
            addWitness(root,record.witness);
            const credit=el('p','Hebrew: ETCBC Text-Fabric 2.0 (Abegg, Bowley and Cook; Jacobs, Naaijer and Roorda). ');
            credit.className='db-isaiah-credit';
            credit.append(external('Source and CC BY-NC 4.0 terms',new URL('source.json',base).href));
            root.append(credit);
        }
        if (!options.photo) return;
        for (const segment of record.segments) {
            if (!new RegExp('^'+imagePrefix+'[0-9-]+c[0-9]+\\.webp$').test(segment.image)) throw Error('Unexpected image path');
            const approved=segment.status==='approved-pilot-geometry';
            const figure=el('figure');
            const image=el('img');
            image.src=new URL(segment.image,base).href;
            image.alt='Isaiah '+chapter+':'+verse+', column '+segment.column;
            image.loading='lazy';image.decoding='async';
            image.addEventListener('error',()=>image.replaceWith(el('p','Photograph unavailable; Bible text is unchanged.')),{once:true});
            const caption=el('figcaption','Column '+segment.column+' · lines '+segment.lines.join('–')+
                ' · '+(approved?'Approved pilot geometry':'Provisional photographic alignment'));
            figure.append(image,caption);root.append(figure);
        }
        const credit=el('p','Photograph: Ardon Bar Hama / Israel Museum, Jerusalem. ');
        credit.className='db-isaiah-credit';
        credit.append(external('Source and attribution','https://commons.wikimedia.org/wiki/File:Great_Isaiah_Scroll.jpg'),
           document.createTextNode(' · '),external('Rights and qualifications',new URL('rights-register.json',base).href));
        root.append(credit);
    } catch (error) {
        if(root.isConnected) root.replaceChildren(el('p','Great Isaiah Scroll data unavailable. Bible text remains available.'));
    }
}
function clear(key,item){observer?.unobserve(item.root);item.root.remove();mounted.delete(key);}
export function syncIsaiah(nodes,options,combinedRoot,combined){
    const wanted=new Map(), enabled=options.text||options.photo, mode=JSON.stringify(options);
    if(enabled) for(const node of nodes){
        const id=node.dataset.verseId;
        if(isaiahKey(id)&&!wanted.has(id))wanted.set(id,combined?combinedRoot:node);
    }
    for(const [id,item] of mounted)if(wanted.get(id)!==item.parent||!item.root.isConnected||item.mode!==mode)clear(id,item);
    if(combinedRoot.hidden===Boolean(enabled&&combined&&wanted.size))combinedRoot.hidden=!(enabled&&combined&&wanted.size);
    if(!observer&&typeof IntersectionObserver==='function'){
        observer=new IntersectionObserver(entries=>{
            for(const entry of entries)if(entry.isIntersecting){
                observer.unobserve(entry.target);
                const item=[...mounted.values()].find(x=>x.root===entry.target);
                if(item)void renderIsaiah(item.root,item.id,item.options);
            }
        },{rootMargin:'250px 0px'});
    }
    for(const [id,parent] of wanted){
        if(mounted.has(id))continue;
        const root=el('section','Great Isaiah Scroll · loads when nearby');
        root.className='db-isaiah-scroll';
        parent.append(root);mounted.set(id,{id,parent,root,mode,options});
        if(observer)observer.observe(root);else void renderIsaiah(root,id,options);
    }
    if(combined){
        const order=[...wanted.keys()].map(id=>mounted.get(id).root);
        if(order.some((node,i)=>combinedRoot.children[i]!==node))combinedRoot.append(...order);
    }
}
function mount(){
    const anchor=document.querySelector('#show-leningrad')?.closest('label');
    const range=document.querySelector('#manuscript-range');
    if(!anchor||!range||document.querySelector('#db-isaiah-controls'))return;
    const settings=el('div');settings.id='db-isaiah-controls';
    const checkbox=(id,text)=>{
        const label=el('label');const control=el('input');control.id=id;control.type='checkbox';
        label.append(control,document.createTextNode(' '+text));settings.append(label);return control;
    };
    const translation=checkbox('show-great-isaiah-text','Great Isaiah Scroll text');
    const photos=checkbox('show-great-isaiah-scroll','Great Isaiah Scroll photographs');
    // Follow the selected reader as its native frame reloads; don't change native preferences.
    for(const [control,key] of [[translation,'db-1qisaa-text'],[photos,'db-1qisaa-photo']]){
        try{control.checked=sessionStorage.getItem(key)==='1'}catch{}
        control.addEventListener('change',()=>{try{sessionStorage.setItem(key,control.checked?'1':'0')}catch{}});
    }

    anchor.after(settings);
    const combinedRoot=el('section');combinedRoot.hidden=true;combinedRoot.id='db-isaiah-combined';
    combinedRoot.setAttribute('aria-label','Great Isaiah Scroll selected passage');range.after(combinedRoot);
    const style=el('style',`
#db-isaiah-controls{max-width:66rem;margin:.6rem auto;display:flex;gap:.75rem;flex-wrap:wrap}
#db-isaiah-controls[hidden],#db-isaiah-combined[hidden]{display:none!important}
#db-isaiah-combined{max-width:66rem;margin-inline:auto}
.db-isaiah-scroll{margin:.7rem 0;padding:.5rem;border:1px solid var(--line);border-radius:.5rem;min-height:2rem;direction:ltr;text-align:start}
.db-isaiah-scroll h3,.db-isaiah-scroll h4{font-size:1rem;margin:.25rem 0}
.db-isaiah-scroll figure{margin:.5rem 0;max-width:100%}
.db-isaiah-scroll figure img{display:block;max-width:100%;height:auto;border-radius:4px}
.db-isaiah-scroll figcaption,.db-isaiah-credit,.db-isaiah-gloss{font-size:.82rem}
.db-isaiah-hebrew{font-family:serif;font-size:1.18rem}
.db-isaiah-witness .db-isaiah-word{border:0;background:transparent;color:inherit;font:inherit;display:inline;padding:0 .025em;min-height:0;white-space:pre-wrap;cursor:pointer}
.db-isaiah-witness .db-isaiah-word.db-isaiah-active{background:#ffd268;color:#251900;text-decoration:underline}
.db-isaiah-witness .db-isaiah-word:focus-visible{outline:2px solid currentColor}
`);document.head.append(style);
    let pending=false;
    function update(){
        pending=false;
        const nodes=anchor.hidden?[]:[...document.querySelectorAll('.study-card:not([hidden]) section[data-tradition="mt"][data-verse-id]:not([hidden])')].filter(n=>isaiahKey(n.dataset.verseId));
        const hidden=nodes.length===0;
        if(settings.hidden!==hidden)settings.hidden=hidden;
        const combo=document.querySelector('#db-ot-manuscript-layout')?.value==='combined';
        syncIsaiah(nodes,{text:translation.checked,photo:photos.checked},combinedRoot,combo);
    }
    function queue(){if(!pending){pending=true;requestAnimationFrame(update);}}
    document.addEventListener('change',queue,true);
    new MutationObserver(queue).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','data-verse-id']});
    update();
}
if(typeof document!=='undefined') mount();
