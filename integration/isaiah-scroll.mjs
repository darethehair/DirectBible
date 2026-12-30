/* Independent Great Isaiah Scroll column. Loaded only by the unified reader. */
const witnessTitle = "Hebrew Great Isaiah Scroll";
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
const consonants={
    א:'ʾ',ב:'b',ג:'g',ד:'d',ה:'h',ו:'w',ז:'z',ח:'ḥ',ט:'ṭ',י:'y',כ:'k',ך:'k',
    ל:'l',מ:'m',ם:'m',נ:'n',ן:'n',ס:'s',ע:'ʿ',פ:'p',ף:'p',צ:'ṣ',ץ:'ṣ',ק:'q',ר:'r',ש:'š',ת:'t',
};
// Keep the manuscript's consonants and uncertainty. The source edition uses
// caret-parenthesis pairs for supralinear letters (sometimes across tokens).
// Compact brackets are a display convention, not a change to the witness.
export const transliterateIsaiah=surface=>surface
    .replace(/[א-ת]/gu,c=>consonants[c]??c)
    .replace(/\(\^\s*/gu,'⟨').replace(/\s*\^\)/gu,'⟩');
let touchSelection;
function clearTouchSelection(){
    const selection=touchSelection;touchSelection=null;selection?.clear();
}
if(typeof document!=='undefined') document.addEventListener('pointerdown',event=>{
    if(touchSelection&&event.target.closest?.('.db-isaiah-word')!==touchSelection.button)clearTouchSelection();
},true);
const layerLabels={original:'Original',transliteration:'Transliteration',literal:'Literal English',direct:'Direct English'};
function addWitness(root, row, literal, layers, literalNotes=[]) {
    const box=el('div');box.className='db-isaiah-witness';
    const english=el('p'), hebrew=el('p'), transliteration=el('p'), literalEnglish=el('p'), gloss=el('p'), meta=row.alignment.source;
    const addLayer=(type,node)=>{
        node.classList.add('layer-'+type);
        const label=el('span',type==='transliteration'?'Consonantal transliteration (unpointed)':layerLabels[type]);label.className='layer-label';
        const block=el('div');block.dataset.isaiahLayer=type;block.hidden=!layers[type];
        block.append(label,node);box.append(block);
    };
    const nativeNodes=new Map(), englishNodes=new Map();
    hebrew.dir='rtl';hebrew.lang='he';hebrew.className='db-isaiah-hebrew';
    gloss.className='db-isaiah-gloss';gloss.setAttribute('role','status');
    let activeButton=null, activeMode=null;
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
    function clearActive(button){
        if(button&&activeButton!==button)return;
        activeButton=null;activeMode=null;activate([]);
    }
    const link=(button,ids)=>{
        button.type='button';button.className='db-isaiah-word';
        const show=mode=>{activeButton=button;activeMode=mode;activate(ids);};
        let pointerType='';
        button.onpointerenter=e=>{if(e.pointerType!=='touch')show('hover');};
        button.onpointerleave=e=>{if(e.pointerType!=='touch'&&activeMode==='hover')clearActive(button);};
        button.onpointerdown=e=>{pointerType=e.pointerType;};
        button.onfocus=()=>{if(button.matches(':focus-visible'))show('keyboard');};
        button.onblur=()=>{if(activeButton===button){
            if(touchSelection?.button===button)clearTouchSelection();else clearActive(button);
        }};
        button.onclick=e=>{
            if(e.detail===0){show('keyboard');return;}
            if(pointerType==='touch'){
                if(touchSelection?.button===button){clearTouchSelection();return;}
                clearTouchSelection();show('touch');touchSelection={button,clear:()=>clearActive(button)};
            }
        };
        button.onkeydown=e=>{if(e.key==='Escape'){
            if(touchSelection?.button===button)clearTouchSelection();else clearActive(button);
        }};
    };
    box.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch'&&activeMode==='hover')clearActive();});
    function addSpans(container,spans) {
        let previousWord=null;
        for (const span of spans) {
            // A linked span can start with punctuation belonging to the
            // previous word (e.g. “? And”). Keep the original text and IDs,
            // but attach closing punctuation to the previous visual button.
            let text=span.text;
            const closing=previousWord&&text.match(/^[,.;:!?…]+/u)?.[0];
            if(closing){previousWord.append(document.createTextNode(closing));text=text.slice(closing.length);}
            if(!text) continue;
            if(!span.tokens.length){container.append(document.createTextNode(text));previousWord=null;continue;}
            const leading=text.match(/^[ \t]+/u)?.[0];
            if(leading){container.append(document.createTextNode(leading));text=text.slice(leading.length);}
            if(!text){previousWord=null;continue;}
            const button=el('button',text);link(button,span.tokens);container.append(button);previousWord=button;
            for (const id of span.tokens) {
                if(!englishNodes.has(id)) englishNodes.set(id,[]);
                englishNodes.get(id).push(button);
            }
        }
    }
    addSpans(english,row.alignment.spans);
    if(literal) addSpans(literalEnglish,literal);
    else literalEnglish.textContent='Literal English for the Great Isaiah Scroll is in preparation.';
    transliteration.lang='hbo-Latn';
    transliteration.title='Consonantal transcription; vowels are not reconstructed and unpointed shin/sin is not distinguished. Angle brackets show supralinear insertions.';
    let nativeGroup=null, romanGroup=null, separator='';
    for (const token of row.tokens) {
        const item=meta[token.id];
        const label=token.marked;
        const linked=item?.status!=='transcription-punctuation';
        // A displayed sof pasuq belongs to the preceding word. A tagged
        // source separator is kept in the corpus, not as visible spacing.
        const joinsPrevious=nativeGroup&&(separator===''||(!linked&&label==='׃'));
        if(!joinsPrevious){
            if(separator){hebrew.append(document.createTextNode(separator));transliteration.append(document.createTextNode(separator));}
            nativeGroup=el('span');romanGroup=el('span');
            nativeGroup.className=romanGroup.className='db-isaiah-token-group';
            hebrew.append(nativeGroup);transliteration.append(romanGroup);
        }
        const node=el(linked?'button':'span',label);
        if(linked){link(node,[token.id]);node.setAttribute('aria-label',[label,item.lemma,item.grammar].filter(Boolean).join(', '));}
        nativeNodes.set(token.id,node);nativeGroup.append(node);
        const roman=el(linked?'button':'span',transliterateIsaiah(label));
        if(linked){
            link(roman,[token.id]);
            if(!englishNodes.has(token.id)) englishNodes.set(token.id,[]);
            englishNodes.get(token.id).push(roman);
        }
        romanGroup.append(roman);separator=token.after;
    }
    if(separator){hebrew.append(document.createTextNode(separator));transliteration.append(document.createTextNode(separator));}
    const notes=el('details');notes.append(el('summary','Translation notes and manuscript marks'),el('p',row.reviewNote),el('p','Square brackets mark restored text; # and ? mark uncertainty. The Hebrew retains all pinned transcription marks. In consonantal transliteration, ⟨…⟩ denotes supralinear insertions; vowels and shin/sin distinction are not reconstructed.'));
    if(layers.literal&&literalNotes.length){notes.append(el('h4','Literal English notes'),...literalNotes.map(note=>el('p',note)));}
    addLayer('original',hebrew);addLayer('transliteration',transliteration);
    addLayer('literal',literalEnglish);addLayer('direct',english);
    box.append(gloss,notes);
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
        root.replaceChildren(el('h2',witnessTitle+' · Isaiah '+chapter+':'+verse));
        const record=data[String(verse)];
        if (!record) {root.append(el('p','No indexed Great Isaiah Scroll entry for this verse. The MT and Swete texts are unchanged.'));return;}
        if (options.text) {
            addWitness(root,record.witness,record.literalSpans,options.layers,record.literalNotes);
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
function clear(key,item){
    if(touchSelection&&item.root.contains(touchSelection.button))clearTouchSelection();
    observer?.unobserve(item.root);item.root.remove();mounted.delete(key);
    if(!item.column.childElementCount)item.column.remove();
}
export function syncIsaiah(cards,options){
    const wanted=new Map(), enabled=options.text||options.photo, mode=JSON.stringify(options);
    if(enabled)for(const [grid,ids] of cards)for(const id of ids){
        if(isaiahKey(id)&&!wanted.has(id))wanted.set(id,grid);
    }
    for(const [id,item] of mounted)if(wanted.get(id)!==item.grid||!item.root.isConnected||item.mode!==mode)clear(id,item);
    if(!observer&&typeof IntersectionObserver==='function'){
        observer=new IntersectionObserver(entries=>{
            for(const entry of entries)if(entry.isIntersecting){
                observer.unobserve(entry.target);
                const item=mounted.get(entry.target.dataset.isaiahId);
                if(item?.root===entry.target)void renderIsaiah(item.root,item.id,item.options);
            }
        },{rootMargin:'250px 0px'});
    }
    for(const [id,grid] of wanted){
        if(mounted.has(id))continue;
        let column=grid.querySelector(':scope > .db-isaiah-column');
        if(!column){column=el('div');column.className='db-isaiah-column';column.setAttribute('aria-label',witnessTitle);grid.append(column);}
        const root=el('section','Great Isaiah Scroll · loads when nearby');
        root.className='db-isaiah-scroll';root.dataset.isaiahId=id;
        column.append(root);mounted.set(id,{id,grid,column,root,mode,options});
        if(observer)observer.observe(root);else void renderIsaiah(root,id,options);
    }
}
function mount(){
    const anchor=document.querySelector('#show-leningrad')?.closest('label');
    if(!anchor||document.querySelector('#db-isaiah-controls'))return;
    const settings=el('div');settings.id='db-isaiah-controls';
    const checkbox=(id,text)=>{
        const label=el('label');const control=el('input');control.id=id;control.type='checkbox';
        label.append(control,document.createTextNode(' '+text));settings.append(label);return control;
    };
    const native=document.getElementById('reading-mode');
    if(!native)return;
    const photos=checkbox('show-great-isaiah-scroll','Great Isaiah Scroll photographs');
    const witnessSet=el('fieldset');witnessSet.id='db-reading-witnesses';
    witnessSet.append(el('legend','Reading view'));
    const names=['mt','lxx','scroll'];
    const witnesses={};
    for(const [key,label] of [['mt','MT'],['lxx','LXX'],['scroll','Great Isaiah Scroll']]){
        const option=checkbox('db-reading-'+key,label);witnesses[key]=option;witnessSet.append(option.parentElement);
    }
    const witnessStatus=el('span');witnessStatus.setAttribute('role','status');witnessSet.append(witnessStatus);
    const nativeLabels=[...native.labels];
    const nativeChoice=native.closest('.db-ot-reading-choice');
    const layerGrid=nativeChoice?.parentElement.querySelector('.db-ot-layer-grid');
    if(layerGrid)layerGrid.prepend(witnessSet);
    else (nativeLabels.find(label=>label.contains(native))??native).after(witnessSet);
    witnessSet.hidden=true;
    let active=false,applying=false;
    const read=key=>{try{return localStorage.getItem('directbible.isaiah.'+key)}catch{return null}};
    const save=(key,value)=>{try{localStorage.setItem('directbible.isaiah.'+key,value)}catch{}};
    const valid=value=>Array.isArray(value)&&value.length&&value.every(k=>names.includes(k));
    const otherDss=()=>witnessSet.querySelector('#db-dss-reading-dss')?.checked===true;
    const fromNative=()=>native.value==='mt'?['mt']:native.value==='lxx'?['lxx']:['mt','lxx'];
    const chosen=()=>names.filter(k=>witnesses[k].checked);
    function reflectWitnesses(selected){
        for(const k of names)witnesses[k].checked=selected.includes(k);
    }
    function applyWitnesses(){
        const selected=chosen();
        const nativeMode=selected.includes('lxx')?(selected.includes('mt')?'parallel':'lxx'):'mt';
        document.documentElement.classList.toggle('db-isaiah-only',active&&selected.length===1&&selected[0]==='scroll');
        if(native.value!==nativeMode){
            applying=true;
            native.value=nativeMode;native.dispatchEvent(new Event('change',{bubbles:true}));
            applying=false;
        }
        save('witnesses',selected.join(','));
    }
    for(const option of Object.values(witnesses))option.addEventListener('change',()=>{
        if(!chosen().length&&!otherDss()){
            option.checked=true;witnessStatus.textContent='Keep at least one witness selected.';return;
        }
        witnessStatus.textContent='';
        applyWitnesses();queue();
    });
    witnessSet.addEventListener('change',ev=>{if(ev.target.id==='db-dss-reading-dss'){applyWitnesses();queue()}});
    native.addEventListener('change',()=>{
        if(!active||applying)return;
        const selected=fromNative();
        if(witnesses.scroll.checked)selected.push('scroll');
        reflectWitnesses(selected);queue();
    });
    photos.checked=read('photo')==='1';
    photos.addEventListener('change',()=>save('photo',photos.checked?'1':'0'));

    const layerSet=el('fieldset');layerSet.id='db-isaiah-layers';layerSet.dataset.dbLayers='scroll';layerSet.append(el('legend',layerGrid?witnessTitle:witnessTitle+' layers'));
    const layers={};
    for(const [key,label] of Object.entries(layerLabels)){
        const input=checkbox('show-great-isaiah-'+key,label);
        input.checked=read('layer-'+key)!=='0';
        input.addEventListener('change',()=>save('layer-'+key,input.checked?'1':'0'));
        layers[key]=input;layerSet.append(input.parentElement);
    }
    const manuscriptControls=anchor.closest('.db-ms-controls');
    if(layerGrid)layerGrid.append(layerSet);
    else settings.append(layerSet);
    if(manuscriptControls){
        const manuscriptSet=el('fieldset');manuscriptSet.className='db-manuscript-options';
        manuscriptSet.append(el('legend','Manuscript images'),...manuscriptControls.children,photos.parentElement);
        manuscriptControls.append(manuscriptSet);
    }else anchor.after(settings);
    // Keep a mount marker even when the shared UI hosts both sets of controls.
    settings.hidden=true;
    if(!settings.isConnected)anchor.after(settings);
    const style=el('style',`
#db-isaiah-controls{max-width:66rem;margin:.6rem auto;display:flex;gap:.75rem;flex-wrap:wrap}
#db-isaiah-controls[hidden],#db-reading-witnesses[hidden],#db-isaiah-layers[hidden],
.db-manuscript-options label[hidden]{display:none!important}
.db-manuscript-options{box-sizing:border-box;min-width:0;display:grid;gap:.45rem .75rem;margin:0;padding:.5rem .65rem .65rem;border:1px solid var(--line);border-radius:9px}
.db-manuscript-options legend{font:600 .84rem system-ui;padding:0 .25rem;color:var(--ink)}
.db-manuscript-options label{display:flex;flex-wrap:nowrap;align-items:flex-start;gap:.4rem;margin:0!important;min-width:0;max-width:none!important;color:var(--muted);font:650 .8rem/1.45 system-ui;overflow-wrap:anywhere;cursor:pointer}
.db-manuscript-options input:is([type=checkbox]){flex:none;margin:.14em 0 0}
@media(max-width:540px){.db-manuscript-options label{min-height:32px;align-items:center}}
#db-reading-witnesses{min-width:0}
#reader-controls .db-ot-reading-choice[hidden],#reader-controls label[for="reading-mode"][hidden]{display:none!important}
#reader-controls .db-ot-layer-grid #db-reading-witnesses{
 grid-column:1/-1;grid-template-columns:repeat(3,minmax(0,max-content));column-gap:1rem;
}
#db-reading-witnesses [role="status"]{grid-column:1/-1}
#db-reading-witnesses [role="status"]:empty{display:none}
@media(max-width:540px){#reader-controls .db-ot-layer-grid #db-reading-witnesses{grid-template-columns:repeat(2,minmax(0,max-content))}}
.db-isaiah-only .study-card:has(.db-isaiah-column) > main > :is([data-tradition],[data-reading-column]){display:none!important}
.db-isaiah-only .study-card > main.single:has(>.db-isaiah-column){grid-template-columns:minmax(0,1fr)}
.db-isaiah-only .db-isaiah-column{border:0;padding:0}
#db-isaiah-controls fieldset{display:flex;flex-wrap:wrap;gap:.45rem .75rem;border:1px solid var(--line)}
.study-card main:has(>.db-isaiah-column){grid-template-columns:repeat(3,minmax(0,1fr))}
.study-card main.single:has(>.db-isaiah-column){grid-template-columns:repeat(2,minmax(0,1fr))}
.db-isaiah-column{min-width:0;border-inline-start:1px solid var(--line);padding-inline-start:1.25rem}
.db-isaiah-scroll{min-height:2rem;direction:ltr;text-align:start;overflow-wrap:anywhere}
@media(max-width:45rem){
 .study-card main:has(>.db-isaiah-column),.study-card main.single:has(>.db-isaiah-column){grid-template-columns:minmax(0,1fr)}
 .db-isaiah-column{border-inline-start:0;padding-inline-start:0;border-top:1px solid var(--line);padding-top:1rem}
}
.db-isaiah-scroll h3,.db-isaiah-scroll h4{font-size:1rem;margin:.25rem 0}
.db-isaiah-scroll figure{margin:.5rem 0;max-width:100%}
.db-isaiah-scroll figure img{display:block;max-width:100%;height:auto;border-radius:4px}
.db-isaiah-scroll figcaption,.db-isaiah-credit,.db-isaiah-gloss{font-size:.82rem}
.db-isaiah-hebrew[dir=rtl]{text-align:left}
.db-isaiah-witness .db-isaiah-word{border:0;background:transparent;color:inherit;font:inherit;display:inline;padding:0 .025em;min-height:0;white-space:pre-wrap;cursor:pointer}
/* Linked multiword English controls must retain the paragraph's left edge
   when the browser wraps their internal text in narrow witness columns. */
.db-isaiah-witness :is([data-isaiah-layer=literal],[data-isaiah-layer=direct]) > p{direction:ltr;text-align:left}
.db-isaiah-witness :is([data-isaiah-layer=literal],[data-isaiah-layer=direct]) .db-isaiah-word{text-align:left}
.db-isaiah-token-group{display:inline-block;white-space:nowrap;unicode-bidi:isolate}
.db-isaiah-witness .db-isaiah-token-group .db-isaiah-word{padding-inline:0}
.db-isaiah-witness .db-isaiah-word.db-isaiah-active{background:#ffd268;color:#251900;text-decoration:underline}
.db-isaiah-witness .db-isaiah-word:focus-visible{outline:2px solid currentColor}
`);document.head.append(style);
    let pending=false;
    function update(){
        pending=false;
        const lxxOnly=document.querySelector('#reading-mode')?.value==='lxx';
        const mtSelector='section[data-tradition="mt"][data-verse-id^="mt/wlc/Isa/"]'+(lxxOnly?'':':not([hidden])');
        const cards=[...document.querySelectorAll('.study-card:not([hidden]) > main')].map(grid=>
            [grid,[...grid.querySelectorAll(mtSelector)].map(n=>n.dataset.verseId)]).filter(([,ids])=>ids.length);
        const visible=cards.length>0;
        if(active!==visible){
            active=visible;
            if(!nativeChoice)for(const element of [native,...nativeLabels])element.hidden=active;
            witnessSet.hidden=!active;
            if(active){
                let incoming;try{incoming=JSON.parse(document.documentElement.dataset.dbIsaiahRoute||'null')}catch{}
                delete document.documentElement.dataset.dbIsaiahRoute;
                const saved=read('witnesses')?.split(',');
                reflectWitnesses(incoming?.dssOnly&&Array.isArray(incoming?.witnesses)&&!incoming.witnesses.length?[]:valid(incoming?.witnesses)?incoming.witnesses:valid(saved)?saved:fromNative());
                if(incoming?.layers)for(const [k,option] of Object.entries(layers)){
                    option.checked=incoming.layers.includes(k);save('layer-'+k,option.checked?'1':'0');
                }
                if(typeof incoming?.photo==='boolean'){
                    photos.checked=incoming.photo;save('photo',photos.checked?'1':'0');
                }
                applyWitnesses();
            }else{
                document.documentElement.classList.remove('db-isaiah-only');
                witnessStatus.textContent='';
            }
        }
        const text=active&&witnesses.scroll.checked;
        const fallbackVisible=text&&settings.childElementCount>0;
        if(settings.hidden===fallbackVisible)settings.hidden=!fallbackVisible;
        if(layerSet.hidden===text)layerSet.hidden=!text;
        if(photos.parentElement.hidden===text)photos.parentElement.hidden=!text;
        syncIsaiah(cards,{text,photo:text&&photos.checked,layers:Object.fromEntries(Object.entries(layers).map(([key,input])=>[key,input.checked]))});
    }
    function queue(){if(!pending){pending=true;requestAnimationFrame(update);}}
    document.addEventListener('change',queue,true);
    new MutationObserver(queue).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','data-verse-id']});
    update();
}
if(typeof document!=='undefined') mount();

// Publisher uses the same marked consonants and literal/direct span text as
// the interactive witness. The labels are transcription navigation, not
// ancient verse numbers; 2:10 is absent in this pinned edition.
const publicationVerseMax=Object.freeze([31,22,26,6,30,13,25,23,20,34,16,6,22,32,9,14,14,7,25,6,17,25,18,23,12,21,13,29,24,33,9,20,24,17,10,22,38,22,8,31,29,25,28,28,25,13,15,22,26,11,23,15,12,17,13,12,21,14,21,22,11,12,19,11,25,24]);
const absentPublicationVerse=(chapter,verse)=>chapter===2&&verse===10;
export function isaiahPublicationScope(reference) {
    const target=String(reference).trim().replace(/[–—]/g,'-');
    if(/^Isaiah$/i.test(target))return {first:1,last:66,from:1,to:publicationVerseMax[65]};
    const m=target.match(/^Isaiah\s+(\d+)(?::(\d+))?(?:\s*-\s*(\d+)(?::(\d+))?)?$/i);
    if(!m)throw Error('Great Isaiah Scroll export requires an Isaiah passage, chapter, range or the book of Isaiah.');
    const [,c,v,end,ev]=m,first=Number(c),last=end?(v&&!ev?first:Number(end)):first;
    if(first<1||first>66||last<first||last>66)throw Error('Invalid Isaiah Scroll chapter range (1–66).');
    const from=v?Number(v):1,to=end?(v&&!ev?Number(end):ev?Number(ev):publicationVerseMax[last-1]):v?Number(v):publicationVerseMax[last-1];
    if(from<1||from>publicationVerseMax[first-1]||to<1||to>publicationVerseMax[last-1]||(first===last&&to<from))throw Error('Invalid Isaiah Scroll verse range.');
    return {first,last,from,to};
}
export function isaiahPublicationRecord(record,chapter,verse) {
    const ref='Isaiah '+chapter+':'+verse,id='1QIsa-a/Isa/'+chapter+'/'+verse;
    if(absentPublicationVerse(chapter,verse)){
        if(record!==undefined)throw Error('Unexpected content at the documented Isaiah Scroll transcription gap: '+ref);
        return {chapter,verse,ref,missing:true};
    }
    const row=record?.witness;
    if(row?.id!==id||row.canonicalLabel!=='Isa.'+chapter+'.'+verse||!Array.isArray(row.tokens)||!row.tokens.length||!row.alignment?.source)throw Error('Missing or invalid Great Isaiah Scroll record: '+ref);
    const meta=row.alignment.source;
    let original='',separator='',previous=false;
    const locations=new Map();
    for(const token of row.tokens){
        if(typeof token.marked!=='string'||typeof token.after!=='string'||!meta[token.id]||!Number.isInteger(token.column)||!Number.isInteger(token.line))throw Error('Invalid Scroll source position: '+ref);
        // Exactly the interactive reader's punctuation-joining rule.
        const joins=previous&&(separator===''||(meta[token.id].status==='transcription-punctuation'&&token.marked==='׃'));
        if(!joins)original+=separator;
        original+=token.marked;separator=token.after;previous=true;
        if(!locations.has(token.column))locations.set(token.column,new Set());
        locations.get(token.column).add(token.line);
    }
    original+=separator;
    const join=spans=>Array.isArray(spans)&&spans.length&&spans.every(s=>typeof s.text==='string')?spans.map(s=>s.text).join(''):null;
    const literal=join(record.literalSpans),direct=join(row.alignment.spans);
    if(!original.trim()||!literal?.trim()||!direct?.trim()||direct!==row.directDraft)throw Error('Incomplete independent Great Isaiah Scroll layers: '+ref);
    if(typeof row.reviewNote!=='string'||(record.literalNotes!==undefined&&(!Array.isArray(record.literalNotes)||!record.literalNotes.every(n=>typeof n==='string'))))throw Error('Invalid Scroll editorial notes: '+ref);
    return {chapter,verse,ref,id,missing:false,
        values:[original,transliterateIsaiah(original),literal,direct],
        location:[...locations].map(([column,lines])=>'Column '+column+', line'+(lines.size===1?' ':'s ')+[...lines].sort((a,b)=>a-b).join(', ')).join('; '),
        notes:[row.reviewNote,...(record.literalNotes||[])].filter(n=>n.trim())};
}
export async function loadIsaiahPublication(reference,loadChapter=loadIsaiahChapter) {
    const {first,last,from,to}=isaiahPublicationScope(reference),result=[];
    for(let chapter=first;chapter<=last;chapter++){
        const data=await loadChapter(chapter),expected=Array.from({length:publicationVerseMax[chapter-1]},(_,i)=>i+1).filter(v=>!absentPublicationVerse(chapter,v)).map(String);
        if(!data||Array.isArray(data)||Object.keys(data).sort((a,b)=>Number(a)-Number(b)).join(',')!==expected.join(','))throw Error('Incomplete or unexpected Scroll transcription for Isaiah '+chapter+'. No other witness was substituted.');
        const lower=chapter===first?from:1,upper=chapter===last?to:publicationVerseMax[chapter-1];
        for(let verse=lower;verse<=upper;verse++)result.push(isaiahPublicationRecord(data[String(verse)],chapter,verse));
    }
    return result;
}

