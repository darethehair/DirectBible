import {hebrewId,strongLink,stepLink,renderDictionary} from './lexicon.mjs';
import { highlight } from "./highlight.mjs";
import { loadReaderCorpus, readReaderIndex } from "./corpus.mjs";
window.directBibleReadOTIndex = readReaderIndex.bind(null);
let pickerOnly = location.hash === "#picker";
const manuscriptModules = new Map(), manuscriptPending = new Map();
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
const syncLeningradPassage=(...args)=>lazyPassage('hebrew','syncLeningradPassage',...args);

const main = document.querySelector("main");
const titles = ["Hebrew MT", "Greek LXX"];
const BOOKS=[{"code":"Gen","name":"Genesis","slug":"genesis"},{"code":"Exod","name":"Exodus","slug":"exodus"},{"code":"Lev","name":"Leviticus","slug":"leviticus"},{"code":"Num","name":"Numbers","slug":"numbers"},{"code":"Deut","name":"Deuteronomy","slug":"deuteronomy"},{"code":"Josh","name":"Joshua","slug":"joshua"},{"code":"Judg","name":"Judges","slug":"judges"},{"code":"Ruth","name":"Ruth","slug":"ruth"},{"code":"1Sam","name":"1 Samuel","slug":"1-samuel"},{"code":"2Sam","name":"2 Samuel","slug":"2-samuel"},{"code":"1Kgs","name":"1 Kings","slug":"1-kings"},{"code":"2Kgs","name":"2 Kings","slug":"2-kings"},{"code":"1Chr","name":"1 Chronicles","slug":"1-chronicles"},{"code":"2Chr","name":"2 Chronicles","slug":"2-chronicles"},{"code":"Ezra","name":"Ezra","slug":"ezra"},{"code":"Neh","name":"Nehemiah","slug":"nehemiah"},{"code":"Esth","name":"Esther","slug":"esther"},{"code":"Job","name":"Job","slug":"job"},{"code":"Ps","name":"Psalms","slug":"psalms"},{"code":"Prov","name":"Proverbs","slug":"proverbs"},{"code":"Eccl","name":"Ecclesiastes","slug":"ecclesiastes"},{"code":"Song","name":"Song of Songs","slug":"song-of-songs"},{"code":"Isa","name":"Isaiah","slug":"isaiah"},{"code":"Jer","name":"Jeremiah","slug":"jeremiah"},{"code":"Lam","name":"Lamentations","slug":"lamentations"},{"code":"Ezek","name":"Ezekiel","slug":"ezekiel"},{"code":"Dan","name":"Daniel","slug":"daniel"},{"code":"Hos","name":"Hosea","slug":"hosea"},{"code":"Joel","name":"Joel","slug":"joel"},{"code":"Amos","name":"Amos","slug":"amos"},{"code":"Obad","name":"Obadiah","slug":"obadiah"},{"code":"Jonah","name":"Jonah","slug":"jonah"},{"code":"Mic","name":"Micah","slug":"micah"},{"code":"Nah","name":"Nahum","slug":"nahum"},{"code":"Hab","name":"Habakkuk","slug":"habakkuk"},{"code":"Zeph","name":"Zephaniah","slug":"zephaniah"},{"code":"Hag","name":"Haggai","slug":"haggai"},{"code":"Zech","name":"Zechariah","slug":"zechariah"},{"code":"Mal","name":"Malachi","slug":"malachi"}];
const bookByCode=new Map(BOOKS.map(b=>[b.code,b]));
const referenceLabel=v=>v.native_reference.replace(/^\S+/,code=>bookByCode.get(code)?.name||code);
const traditions = [
    { name: "Hebrew", sourceLabel: "Hebrew · MT", language: "hbo", direction: "rtl" },
    { name: "Greek", sourceLabel: "Greek · LXX", language: "grc", direction: "ltr" },
];

function renderVerse(verse, index) {
    const sourceLanguages = new Set(verse.source_tokens.map(token => token.language));
    const mixed = sourceLanguages.has("hbo") && sourceLanguages.has("arc");
    const edition = verse.id.split("/")[1];
    const tradition = edition === "swete-old-greek"
        ? { ...traditions[index], sourceLabel: "Greek · Old Greek (Swete)" }
        : !index && sourceLanguages.has("arc")
            ? { name: "Biblical Aramaic", sourceLabel: "Biblical Aramaic · MT", language: "arc", direction: "rtl" }
            : traditions[index];
    const section = document.createElement("section");
    const title = document.createElement("h2");
    section.dataset.tradition = index ? "lxx" : "mt";
    section.dataset.verseId = verse.id;
    title.textContent = mixed ? "Hebrew and Biblical Aramaic" : tradition.language === "arc" ? "Biblical Aramaic MT" : titles[index];
    section.append(title);
    const controls = new Map();
    let pinned = null;

    function paint(id) {
        const targets = id ? highlight(verse, id) : new Set();
        for (const [key, control] of controls) {
            control.classList.toggle("active", targets.has(key));
        }
    }

    const suppliedReasons = new Map(verse.edges
        .filter(edge => edge.relation === "supplied" && !edge.source_ids.length)
        .flatMap(edge => edge.target_ids.map(id => [id, edge.reason])));

    function token(item) {
        if (item.kind === "punctuation") return document.createTextNode(item.surface);
        if (suppliedReasons.has(item.id)) {
            const span = document.createElement("span");
            span.textContent = item.surface;
            span.title = suppliedReasons.get(item.id);
            span.dataset.token = item.id;
            span.addEventListener("click",()=>{if(picking)selectWord(verse,item)});
            return span;
        }
        const button = document.createElement("button");
        button.textContent = item.surface;
        button.dataset.token = item.id;
        controls.set(item.id, button);
        button.addEventListener("pointerenter", event => {
            if (event.pointerType === "mouse") paint(item.id);
        });
        button.addEventListener("pointerleave", () => paint(pinned));
        button.addEventListener("focus", () => paint(item.id));
        button.addEventListener("blur", () => paint(pinned));
        let pressedType="";
        button.addEventListener("pointerdown",event=>{pressedType=event.pointerType});
        button.addEventListener("pointercancel",()=>{pressedType=""});
        button.addEventListener("click", event => {
            const type=event.pointerType||(event.detail!==0?pressedType:"mouse");
            pressedType="";
            if (picking) { selectWord(verse,item); return; }
            if(event.ctrlKey||event.metaKey||event.altKey||event.shiftKey||window.getSelection()?.toString())return;
            const touch=type==="touch"||type==="pen";
            const same=quickSelection?.button===button;
            if(same&&!quickBox.hidden){closeQuickWord();return}
            if(!same)closeQuickWord();
            pinned=item.id;paint(pinned);
            quickSelection={button,clear:()=>{pinned=null;paint(null)}};
            if(!touch||same)openQuickWord(verse,item,button,touch);
        });
        return button;
    }

    function row(text, items, key, label, language, direction) {
        const caption = document.createElement("small");
        caption.className = "layer-label";
        caption.dataset.layer = key;
        caption.lang = language;
        caption.textContent = label;
        const line = document.createElement("div");
        line.className = `layer-${key}`;
        line.dataset.layer = key;
        line.lang = language;
        line.dir = direction;
        const codepoints = Array.from(text);
        let cursor = 0, precedingEnglishWord = null, punctuationGroup = null;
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
        }
        line.append(codepoints.slice(cursor).join(""));
        section.append(caption, line);
    }

    const components = verse.source_tokens.flatMap(word =>
        word.components.length ? word.components : [word]);
    if (mixed) {
        const start = components.find(item => item.language === "arc").start;
        const codepoints = Array.from(verse.source_text);
        row(codepoints.slice(0, start).join(""), components.filter(item => item.start < start),
            "original", "Hebrew", "hbo", "rtl");
        row(codepoints.slice(start).join(""), components.filter(item => item.start >= start)
            .map(item => ({ ...item, start: item.start - start, end: item.end - start })),
            "original", "Biblical Aramaic", "arc", "rtl");
    } else {
        row(verse.source_text, components, "original", tradition.sourceLabel,
            tradition.language, tradition.direction);
    }

    const languageName = mixed ? "Hebrew–Aramaic" : tradition.name;
    const layers = [
        ["transliteration", "Transliteration"],
        ["literal", `Literal ${languageName}-Order English`],
        ["direct", `Direct ${languageName} Translation`],
    ];
    for (const [key, label] of layers) {
        const { text, tokens } = verse.layers[key];
        row(text, tokens, key, label, key === "transliteration" ? "und-Latn" : "en", "ltr");
    }
    if (verse.notes.length || verse.readings?.length) {
        const details = document.createElement("details");
        details.className = "verse-notes";
        const summary = document.createElement("summary");
        summary.textContent = "Translation notes";
        details.append(summary);
        for (const note of verse.notes) {
            const paragraph = document.createElement("p");
            paragraph.textContent = note;
            details.append(paragraph);
        }
        for (const reading of verse.readings ?? []) {
            const alternate = document.createElement("p");
            alternate.textContent = "Written (ketiv): ";
            const written = document.createElement("bdi");
            written.lang = reading.ketiv.language;
            written.dir = "rtl";
            written.textContent = reading.ketiv.surface;
            alternate.append(written, " · Read (qere): ");
            if (reading.qere) {
                const read = written.cloneNode();
                read.lang = reading.qere.language;
                read.textContent = reading.qere.surface;
                alternate.append(read);
            } else {
                alternate.append("omitted");
            }
            details.append(alternate);
        }
        section.append(details);
    }
    return section;
}

let cards=[], cardByVerse=new Map(), cardData=new WeakMap(), cardOwner=new WeakMap(), emptyCard;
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
}
function renderPassages(verses, correspondence, fixture) {
    const byId = new Map(verses.map(verse => [verse.id, verse]));
    const template = document.querySelector(".study-card");
    emptyCard = template.cloneNode(true);
    const parent=template.parentElement;
    template.remove();
    const add = card => {cards.push(card);};
    for (const [index, mapping] of correspondence.entries()) {
        const card = {dataset:{},id:"",title:"",node:null};
        const hebrew = mapping.mt.map(id => byId.get(id));
        const greek = mapping.lxx.map(id => byId.get(id));
        const firstReference = hebrew[0].native_reference;
        const multiple = hebrew.length > 1;
        const heading = referenceLabel(hebrew[0]);
        card.dataset.book = bookByCode.get(hebrew[0].id.split("/")[2])?.name || firstReference.split(" ")[0];
        card.dataset.chapter = firstReference.match(/(\d+):/)[1];
        card.dataset.verses = hebrew.map(v => v.native_reference.match(/:(\d+)/)[1]).join(",");
        card.title = multiple
            ? `${heading}–${hebrew.at(-1).native_reference.split(":").at(-1)}` : heading;
        cardData.set(card,{hebrew,greek,mapping});
        for(const v of [...hebrew,...greek])cardByVerse.set(v.id,card);
        add(card);
    }
    if(fixture && !byId.has(fixture.id)){const card={id:"daniel-2-4",dataset:{book:"Daniel",chapter:"2",verses:"4"},title:"Daniel 2:4",node:null};cardData.set(card,{hebrew:[fixture],greek:[],fixture:true});cardByVerse.set(fixture.id,card);add(card);}
    const credits=emptyCard.querySelector("footer");if(credits){credits.id="source-credits";parent.after(credits);}
}
function mountCard(card){
    if(card.querySelector("main"))return;
    const {hebrew,greek,fixture,mapping}=cardData.get(card);
    const firstReference=hebrew[0].native_reference,multiple=hebrew.length>1;
    const main=document.createElement("main");main.setAttribute("aria-label","Parallel readings");card.append(main);
    if(fixture){main.append(renderVerse(hebrew[0],0));return;}
    function readingColumn(readings, traditionIndex, key) {
            const sections = readings.map(verse => renderVerse(verse, traditionIndex));
            if (sections.length === 1) return sections[0];
            const column = document.createElement("div");
            column.dataset.readingColumn = key;
            sections.forEach((section, i) => {
                const reference = referenceLabel(readings[i]);
                section.querySelector("h2").append(` · ${reference}`);
            });
            column.append(...sections);
            return column;
        }
        const greekColumn = readingColumn(greek, 1, "lxx");
        card.querySelector("main").replaceChildren(readingColumn(hebrew, 0, "mt"), greekColumn);
        if (mapping?.relation === "partial" && mapping.provenance) {
            const note = document.createElement("p");
            note.className = "hint";
            note.setAttribute("role","note");
            note.textContent = mapping.mapping_id === "dan-5-17"
                ? "Aramaic Daniel 5:18–22 has no direct counterpart in the Old Greek Septuagint. The Greek passages below (5:17 and 5:23) correspond only to portions of Aramaic 5:17–25."
                : "Partial MT/LXX correspondence: " + mapping.provenance;
            const column = greekColumn.matches("[data-reading-column]") ? greekColumn : greekColumn.querySelector("h2");
            if (column === greekColumn) column.prepend(note); else column.after(note);
        }
        if (greek.length === 1 && (multiple || greek[0].native_reference !== firstReference)) {
            const note = document.createElement("p");
            note.className = "hint";
            note.textContent = `Swete reference: ${referenceLabel(greek[0])}`;
            greekColumn.querySelector("h2").after(note);
        }
}

// DirectBible: mount existing manuscript viewers beside their native records.
const inlineOT=new Map();
const manuscriptLayoutOT=document.createElement('select');
manuscriptLayoutOT.id='db-ot-manuscript-layout';
manuscriptLayoutOT.setAttribute('aria-label','Manuscript layout');
for(const [value,label] of [['inline','Inline — each verse'],['combined','Combined — selected passage']])manuscriptLayoutOT.add(new Option(label,value));
const manuscriptLayoutOTLabel=document.createElement('label');
manuscriptLayoutOTLabel.style.cssText='display:flex;align-items:center;flex-wrap:wrap;gap:.5rem;margin:.5rem 0';
manuscriptLayoutOTLabel.append('Manuscript layout ',manuscriptLayoutOT);
document.querySelector('#show-alexandrinus').closest('label').after(manuscriptLayoutOTLabel);
let manuscriptLayoutOTMode='';
const manuscriptLayoutOTPrefs={};
manuscriptLayoutOT.onchange=()=>{manuscriptLayoutOTPrefs[view]=manuscriptLayoutOT.value;updateControls()};
function chooseManuscriptLayoutOT(){
 const multi=['chapter','range'].includes(view);
 manuscriptLayoutOTLabel.hidden=!multi;
 manuscriptLayoutOTLabel.style.display=multi?'flex':'none';
 if(manuscriptLayoutOTMode!==view){manuscriptLayoutOTMode=view;manuscriptLayoutOT.value=manuscriptLayoutOTPrefs[view]||(view==='range'?'combined':'inline')}
 return multi?manuscriptLayoutOT.value:'none';
}
let inlineOTObserver=null;
function syncInlineOT(groups){
 const wanted=new Map(groups.flatMap(({nodes,enabled,refFor,draw})=>enabled?nodes.map(node=>[node,{refFor,draw}]):[]));
 for(const [node,item] of inlineOT)if(!wanted.has(node)){
  inlineOTObserver?.unobserve(item.root);
  if(item.loaded)item.draw(item.root,[],false);
  item.root.remove();inlineOT.delete(node);
 }
 if(!inlineOTObserver&&typeof IntersectionObserver==='function'){
  inlineOTObserver=new IntersectionObserver(entries=>{
   for(const entry of entries)if(entry.isIntersecting){
    const item=[...inlineOT.values()].find(x=>x.root===entry.target);
    if(item){inlineOTObserver.unobserve(item.root);item.load()}
   }
  },{rootMargin:'300px 0px'});
 }
 for(const [node,{refFor,draw}] of wanted){
  if(inlineOT.has(node))continue;
  const ref=refFor(node),root=document.createElement('div');
  root.className='db-inline-manuscript';root.dataset.nativeId=node.dataset.verseId;
  root.textContent='Manuscript excerpt · loads when nearby';
  root.style.cssText='margin:.7rem 0;min-height:2rem;overflow-wrap:anywhere';
  const item={root,draw,loaded:false,load(){
   if(item.loaded||inlineOT.get(node)!==item)return;
   item.loaded=true;
   if(ref?.oldGreek){root.textContent='Alexandrinus preserves Theodotion Daniel, not this Old Greek text.';return}
   if(!ref||ref.unsupported){root.textContent='No exact indexed manuscript reference for this native verse.';return}
   draw(root,[ref],true);
  }};
  node.append(root);inlineOT.set(node,item);
  if(inlineOTObserver)inlineOTObserver.observe(root);else item.load();
 }
}

let readerData, renderGeneration=0;
function updateControls() {
    const generation=++renderGeneration;
    if(pickerOnly){updateNavigationButtons();return;}
    const neededCards=view==="compact"?chapterCards():allCards().filter(matchesNavigation);
    const missing=new Set(neededCards.flatMap(card=>{
        const {hebrew,greek}=cardData.get(card);
        return [...hebrew,...greek].filter(v=>!v.source_tokens).map(v=>v.id);
    }));
    const root=document.querySelector("#passages");
    let loading=document.querySelector("#scripture-loading");
    if(!missing.size){
        loading?.remove();
        return renderControls();
    }
    // Remove stale passages while switching books. Existing navigation stays usable.
    for(const card of root.querySelectorAll(".study-card"))removeReadingCard(card);
    document.querySelector("#compact-prose").replaceChildren();
    if(!loading){loading=document.createElement("p");loading.id="scripture-loading";loading.setAttribute("role","status");root.append(loading);}
    const books=new Set([...missing].map(id=>id.split("/")[2]));
    loading.textContent="Loading "+[...books].map(b=>bookByCode.get(b)?.name||b).join(", ")+"…";
    updateNavigationButtons();
    // Coalesce startup restore/refresh and synchronous duplicate change handlers.
    Promise.resolve().then(async()=>{
        if(generation!==renderGeneration)return;
        await readerData.loadVerses([...missing],()=>generation===renderGeneration);
        if(generation===renderGeneration)updateControls();
    }).catch(error=>{
        if(generation!==renderGeneration)return;
        loading.textContent="Unable to load Scripture. "+error.message+" ";
        const retry=document.createElement("button");retry.type="button";retry.textContent="Retry";retry.onclick=updateControls;loading.append(retry);
    });
}
function renderControls() {
    closeQuickWord();
    const mode = document.querySelector("#reading-mode").value;
    const checked = new Set(Array.from(document.querySelectorAll("[data-toggle]:checked"),
        input => input.dataset.toggle));
    const visible=allCards().filter(matchesNavigation).map(readingCard);
    const root=document.querySelector("#passages");
    const keep=new Set(visible);
    for(const card of root.querySelectorAll(".study-card"))if(!keep.has(card))removeReadingCard(card);
    for(const card of visible){mountCard(card);root.append(card);}
    for (const card of visible) {
        const single = mode !== "parallel" || card.id === "daniel-2-4";
        card.querySelector("main").classList.toggle("single", single);
        card.hidden = false;
        for (const column of card.querySelectorAll("[data-reading-column]")) {
            column.hidden = mode !== "parallel" && column.dataset.readingColumn !== mode;
        }
        for (const section of card.querySelectorAll("[data-tradition]")) {
            const tradition = section.dataset.tradition;
            section.hidden = (mode !== "parallel" && tradition !== mode) || (view==="range" && tradition===rangeTradition && !rangeIds.has(section.dataset.verseId));
            for (const layer of section.querySelectorAll("[data-layer]")) {
                layer.hidden = view === "compact" ? layer.dataset.layer !== "direct" : !checked.has(tradition + "." + layer.dataset.layer);
            }
        }
    }
    document.querySelector("#fixture-link").hidden =
        !allCards().some(c=>c.id==="daniel-2-4");
    document.body.classList.toggle("chapter-mode",view==="chapter");
    const chapterHeading=document.querySelector("#chapter-heading");
    chapterHeading.hidden=!["chapter","range","compact"].includes(view);
    chapterHeading.textContent=view==="range"?rangeTitle:bookSelect.value+" "+chapterSelect.value;
    document.body.classList.toggle("range-mode",view==="range");
    renderCompactProse();
    for(const card of visible){
        const number=card.querySelector(".chapter-number");
        number.hidden=view!=="chapter";
        number.textContent=card.dataset.verses.replace(/,/g,"–");
        number.title="Study "+card.querySelector("h1").textContent;
        number.onclick=()=>{view="study";navigate(card)};
    }
    updateNavigationButtons();
    updateGrammar();
    const greekToggle=document.querySelector('#show-alexandrinus');
    const toggle=document.querySelector('#show-leningrad');
    const manuscriptMode=['study','chapter','range'].includes(view);
    const greekEnabled=manuscriptMode&&mode!=='mt',hebrewEnabled=manuscriptMode&&mode!=='lxx';
    greekToggle.closest('label').hidden=!greekEnabled;
    toggle.closest('label').hidden=!hebrewEnabled;
    if(visible.length||document.querySelector('#compact-prose p')){
        if(!window.directBibleFirstScripture){
            window.directBibleFirstScripture=true;
            window.dispatchEvent(new Event('directbible:first-scripture'));
        }
    }
    const greekSections=visible.flatMap(c=>[...c.querySelectorAll('[data-tradition="lxx"]:not([hidden])')]);
    const sections=visible.flatMap(c=>[...c.querySelectorAll('[data-tradition="mt"]:not([hidden])')]);
    const greekRef=section=>{
        const v=cardData.get(section.closest('.study-card'))?.greek.find(v=>v.id===section.dataset.verseId);
        const m=v?.native_reference.match(/^(.*?)\s+(\d+):(\d+)/);
        if(!m)return null;
        return {book:bookByCode.get(m[1])?.name||m[1],chapter:+m[2],verse:+m[3],dgtEligible:v.id.split('/')[1]==='swete'&&/^(.*?)\s+\d+:\d+$/.test(v.native_reference),oldGreek:v.id.split('/')[1]==='swete-old-greek'||m[1]==='Dan'||m[1]==='Daniel'};
    };
    const hebrewRef=section=>{
        const v=cardData.get(section.closest('.study-card'))?.hebrew.find(v=>v.id===section.dataset.verseId);
        const m=v?.native_reference.match(/^(.*?)\s+(\d+):(\d+)$/);
        if(!m)return null;
        return {book:bookByCode.get(m[1])?.name||m[1],chapter:+m[2],verse:+m[3]};
    };
    syncAlexandrinus(greekSections,view==='study'&&greekEnabled&&greekToggle.checked,greekRef);
    syncManuscripts(sections,view==='study'&&hebrewEnabled&&toggle.checked,hebrewRef);
    // Aggregate the visible native verses, including the mapped counterpart
    // in parallel mode. Do not substitute a numeric coordinate for a suffix.
    const rangeRefs=(nodes,tr,refFor)=>{
        const seen=new Set(),refs=[];
        for(const section of nodes){
            const id=section.dataset.verseId;
            if(seen.has(id))continue;seen.add(id);
            const v=cardData.get(section.closest('.study-card'))?.[tr==='mt'?'hebrew':'greek'].find(v=>v.id===id);
            if(!v)continue;
            const ref=refFor(section);
            refs.push({...ref,label:referenceLabel(v),unsupported:!ref||!/^.*?\s+\d+:\d+$/.test(v.native_reference)||!!ref.oldGreek});
        }
        return refs;
    };
    const layout=chooseManuscriptLayoutOT();
    const inlineMode=layout==='inline';
    syncInlineOT([
      {nodes:greekSections,enabled:inlineMode&&greekEnabled&&greekToggle.checked,refFor:n=>rangeRefs([n],'lxx',greekRef)[0],draw:syncAlexandrinusPassage},
      {nodes:sections,enabled:inlineMode&&hebrewEnabled&&toggle.checked,refFor:n=>rangeRefs([n],'mt',hebrewRef)[0],draw:syncLeningradPassage}
    ]);
    const rangeGreek=layout==='combined'&&greekEnabled&&greekToggle.checked;
    const rangeHebrew=layout==='combined'&&hebrewEnabled&&toggle.checked;
    document.querySelector('#manuscript-range').hidden=!(rangeGreek||rangeHebrew);
    syncAlexandrinusPassage(document.querySelector('#range-alexandrinus'),rangeGreek?rangeRefs(greekSections,'lxx',greekRef):[],rangeGreek);
    syncLeningradPassage(document.querySelector('#range-leningrad'),rangeHebrew?rangeRefs(sections,'mt',hebrewRef):[],rangeHebrew);

}

let view = "study", rangeCards=new Set(), rangeTitle="", rangeIds=new Set(), rangeTradition="mt";
const bookSelect = document.querySelector("#book-select");
const chapterSelect = document.querySelector("#chapter-select");
const verseSelect = document.querySelector("#verse-select");
const allCards = () => cards;
const unique = values => [...new Set(values)];
function options(select, values, preferred) {
    select.replaceChildren(...values.map(value => new Option(value, value)));
    if (values.includes(preferred)) select.value = preferred;
}
function chapters(book) {
    return unique(allCards().filter(c => c.dataset.book === book).map(c => c.dataset.chapter));
}
function chapterCards() {
    return allCards().filter(c => c.dataset.book === bookSelect.value && c.dataset.chapter === chapterSelect.value);
}
function fillVerses(preferred) {
    options(verseSelect, unique(chapterCards().flatMap(c => c.dataset.verses.split(","))), preferred);
}
function fillChapters(preferredChapter, preferredVerse) {
    options(chapterSelect, chapters(bookSelect.value), preferredChapter);
    fillVerses(preferredVerse);
}
function matchesNavigation(card) {
    if(view==="range")return rangeCards.has(card);
    if(view==="compact")return false;
    return card.dataset.book === bookSelect.value && card.dataset.chapter === chapterSelect.value &&
        (view !== "study" || card.dataset.verses.split(",").includes(verseSelect.value));
}
function positions() {
    return view === "study" ? allCards() : allCards().filter((c,i,a) => i === 0 ||
        c.dataset.book !== a[i-1].dataset.book || c.dataset.chapter !== a[i-1].dataset.chapter);
}
function currentIndex() {
    return positions().findIndex(c => c.dataset.book === bookSelect.value &&
        c.dataset.chapter === chapterSelect.value && (view !== "study" || c.dataset.verses.split(",").includes(verseSelect.value)));
}
function updateNavigationButtons() {
    const i = currentIndex(), length = positions().length;
    for (const nav of document.querySelectorAll(".passage-nav")) {
        nav.hidden = view==="range";
        nav.querySelector("[data-step='-1']").disabled = i <= 0;
        nav.querySelector("[data-step='1']").disabled = i < 0 || i >= length-1;
        nav.querySelector("[data-position]").textContent = bookSelect.value + " " + chapterSelect.value + (view === "study" ? ":" + verseSelect.value : "");
    }
    verseSelect.disabled = view !== "study";
    for (const button of document.querySelectorAll("[data-view]")) button.setAttribute("aria-pressed", String(button.dataset.view === view));
    document.body.classList.toggle("compact", view === "compact");
    const fixture = bookSelect.value === "Daniel" && !allCards().some(c=>c.dataset.book==="Daniel"&&c.id!=="daniel-2-4");
    const reading = document.querySelector("#reading-mode");
    if (fixture && reading.value === "lxx") reading.value = "mt";
}
function refresh() {
    if (bookSelect.value === "Daniel" && !allCards().some(c=>c.dataset.book==="Daniel"&&c.id!=="daniel-2-4") && document.querySelector("#reading-mode").value === "lxx") document.querySelector("#reading-mode").value = "mt";
    updateControls();
    const query=document.querySelector("#passage-query");
    query.value=view==="range"?rangeTitle:bookSelect.value+" "+chapterSelect.value+(view==="study"?":"+verseSelect.value:"");
    if(view!=="range")document.querySelector("#passage-status").textContent="";
    if(!pickerOnly)try { localStorage.setItem("dgt-ot-location", JSON.stringify([bookSelect.value,chapterSelect.value,verseSelect.value,view,view==="range"?rangeTitle:null,document.querySelector("#reading-mode").value,view==="range"?rangeTradition:null])); } catch {}
}
function navigate(card) {
    if (!card) return;
    bookSelect.value = card.dataset.book;
    fillChapters(card.dataset.chapter,card.dataset.verses.split(",")[0]);
    refresh();
    window.scrollTo(0,0);
}
// Shared links use the MT navigation anchor for ordinary reading views.
// Native range selections retain their own tradition and explicit book.
function shareState(){
 const reading=document.querySelector('#reading-mode').value;
 const ref=view==='range'?rangeTitle:bookSelect.value+' '+chapterSelect.value+(view==='study'?':'+verseSelect.value:'');
 return {ref,view,reading,anchor:bookSelect.value,rangeTradition};
}
function restoreSharedPassage(){
 const q=new URLSearchParams(location.hash.slice(1));
 if(!q.has('ref'))return false;
 const ref=q.get('ref'),target=q.get('view')||'study',mode=q.get('reading')||'parallel';
 const reading=document.querySelector('#reading-mode'),status=document.querySelector('#passage-status');
 if(!ref||ref.length>2000||!['study','chapter','compact','range'].includes(target)||!['parallel','mt','lxx'].includes(mode)){status.textContent='Invalid passage link.';return false;}
 if(target==='range'){
  const previous=reading.value,previousBook=bookSelect.value;
  const tr=q.get('rangeTradition');
  const anchor=q.get('anchor');
  if(anchor&&[...bookSelect.options].some(o=>o.value===anchor))bookSelect.value=anchor;
  reading.value=tr==='lxx'?'lxx':tr==='mt'?'mt':mode;
  document.querySelector('#passage-query').value=ref;
  if(!openPassage(false)){bookSelect.value=previousBook;reading.value=previous;return false;}
  reading.value=mode;updateControls();return true;
 }
 const m=ref.match(/^(.*?)\s+(\d+)(?::(\d+))?$/);
 if(!m||!allCards().some(card=>card.dataset.book===m[1]&&card.dataset.chapter===m[2]&&(target!=='study'||card.dataset.verses.split(',').includes(m[3])))){
  status.textContent='The linked passage is not available in this draft.';return false;
 }
 reading.value=mode;view=target;bookSelect.value=m[1];fillChapters(m[2],m[3]);refresh();return true;
}
async function copyPassageLink(){
 const url=new URL(location.href);url.search='';url.hash=new URLSearchParams(shareState()).toString();
 const status=document.querySelector('#passage-status');
 try{await navigator.clipboard.writeText(url.href);status.textContent='Passage link copied.';}
 catch{status.replaceChildren();const input=document.createElement('input');input.type='url';input.readOnly=true;input.value=url.href;input.setAttribute('aria-label','Shareable passage link');status.append('Copy this link: ',input);input.focus();input.select();}
}
function initNavigation() {
    let saved = [];
    try { saved = JSON.parse(localStorage.getItem("dgt-ot-location") || "[]"); } catch {}
    options(bookSelect, unique(allCards().map(c => c.dataset.book)), saved[0]);
    fillChapters(saved[1],saved[2]);
    if (["study","chapter","compact"].includes(saved[3])) view = saved[3];
    const reading=document.querySelector("#reading-mode");
    if([...reading.options].some(o=>o.value===saved[5]))reading.value=saved[5];
    bookSelect.addEventListener("change",()=>{if(view==="range")view="study";fillChapters();refresh()});
    chapterSelect.addEventListener("change",()=>{if(view==="range")view="study";fillVerses();refresh()});
    verseSelect.addEventListener("change",refresh);
    document.querySelector("#reading-mode").addEventListener("change",refresh);
    document.querySelector("#show-leningrad").addEventListener("change",updateControls);
    document.querySelector("#show-alexandrinus").addEventListener("change",updateControls);
    for (const button of document.querySelectorAll("[data-view]")) button.addEventListener("click",()=>{view=button.dataset.view;refresh()});
    for (const button of document.querySelectorAll("[data-step]")) button.addEventListener("click",()=>navigate(positions()[currentIndex()+Number(button.dataset.step)]));
    document.querySelector("#fixture-link").addEventListener("click",event=>{event.preventDefault();view="study";navigate(allCards().find(c=>c.id==="daniel-2-4"))});
    const theme = document.querySelector("#theme-select");
    try { theme.value = localStorage.getItem("dgt-ot-theme") || "system"; } catch {}
    function applyTheme() {
        if (theme.value === "system") delete document.documentElement.dataset.theme;
        else document.documentElement.dataset.theme = theme.value;
        try { localStorage.setItem("dgt-ot-theme",theme.value); } catch {}
    }
    theme.addEventListener("change",applyTheme);
    applyTheme();
    document.querySelector("#find-passage").onclick=()=>openPassage();
    document.querySelector("#passage-query").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();openPassage()}});
    document.querySelector("#reader-controls").addEventListener("submit",e=>e.preventDefault());
    const numbers=document.querySelector("#continuous-numbers");
    try{numbers.checked=localStorage.getItem("dgt-ot-continuous-numbers")!=="off"}catch{}
    numbers.onchange=()=>{try{localStorage.setItem("dgt-ot-continuous-numbers",numbers.checked?"on":"off")}catch{}renderCompactProse()};
    refresh();
    if(!pickerOnly&&saved[3]==="range"&&typeof saved[4]==="string"){const mode=reading.value;if(saved[6]==="lxx"||saved[6]==="mt")reading.value=saved[6];document.querySelector("#passage-query").value=saved[4];openPassage(false);reading.value=mode;refresh();}
    restoreSharedPassage();
    document.querySelector('#copy-passage-link').onclick=copyPassageLink;
    window.addEventListener('hashchange',restoreSharedPassage);
}
function nativePosition(v){
 const m=v.native_reference.match(/^(\S+)\s+(\d+):(\d+)/);
 return m?{book:bookByCode.get(m[1])?.name||m[1],chapter:+m[2],verse:+m[3]}:null;
}
function openPassage(scroll=true){
 const status=document.querySelector("#passage-status");
 try{
  const input=document.querySelector("#passage-query").value.trim();
  const mode=document.querySelector("#reading-mode").value;
  const tr=mode==="lxx"?"lxx":"mt";
  const selected=new Set();let book=bookSelect.value;
  for(const part of input.replace(/[–—]/g,"-").split(",")){
   const m=part.trim().match(/^(?:(.*?)\s+)?(\d+)(?::(\d+))?(?:\s*-\s*(\d+)(?::(\d+))?)?$/i);
   if(!m)throw Error("Enter a reference such as Genesis 1:1–5 or Genesis 1:30–2:3.");
   if(m[1]){const item=BOOKS.find(b=>[b.name,b.code,b.slug].some(n=>n.toLowerCase()===m[1].toLowerCase()));if(!item)throw Error("Unknown book: "+m[1]);book=item.name;}
   const first=+m[2]*1000+(m[3]?+m[3]:0);
   const last=m[4]?(m[3]&&!m[5]?+m[2]*1000+ +m[4]:+m[4]*1000+(m[5]?+m[5]:999)):(m[3]?first:+m[2]*1000+999);
   if(last<first)throw Error("The range ends before it begins.");
   const candidates=corpus.filter(v=>{const p=nativePosition(v);return tradition(v)===tr&&p?.book===book});
   const matches=candidates.filter(v=>{const p=nativePosition(v),n=p.chapter*1000+p.verse;return n>=first&&n<=last});
   if(!matches.length|| (m[3]&&!candidates.some(v=>{const p=nativePosition(v);return p.chapter*1000+p.verse===first})) || ((m[5]||m[3]&&m[4])&&!candidates.some(v=>{const p=nativePosition(v);return p.chapter*1000+p.verse===last})) || (!m[3]&&!candidates.some(v=>nativePosition(v).chapter===+m[2])) || (m[4]&&!m[3]&&!candidates.some(v=>nativePosition(v).chapter===+m[4])))throw Error("The requested reference is not fully available in this draft.");
   matches.forEach(v=>selected.add(v.id));
  }
  if(selected.size>500)throw Error("Select at most 500 native verses.");
  rangeCards=new Set([...selected].map(id=>cardByVerse.get(id)).filter(Boolean));
  if(!rangeCards.size)throw Error("No matching passages.");
  pickerOnly=false;
  rangeIds=selected;rangeTitle=input;rangeTradition=tr;
  const firstCard=[...rangeCards][0];
  bookSelect.value=firstCard.dataset.book;
  const firstSelected=corpus.find(v=>selected.has(v.id));
  const pos=firstSelected&&nativePosition(firstSelected);
  const preferred=tr==="mt"&&pos?String(pos.verse):firstCard.dataset.verses.split(",")[0];
  fillChapters(firstCard.dataset.chapter,preferred);
  if(selected.size===1&&tr==="mt"){view="study";refresh();if(scroll)window.scrollTo(0,0);status.textContent="";return true}
  view="range";refresh();status.textContent=selected.size+" "+(tr==="mt"?"MT":"LXX")+" verses selected; parallel mode includes their mapped counterparts.";if(scroll)document.querySelector("#chapter-heading").scrollIntoView({block:"start"});return true;
 }catch(e){status.textContent=e.message;return false}
}
function renderCompactProse(){
 const root=document.querySelector("#compact-prose");
 root.hidden=view!=="compact";root.replaceChildren();
 if(view!=="compact")return;
 const mode=document.querySelector("#reading-mode").value,showNumbers=document.querySelector("#continuous-numbers").checked;
 for(const tr of (mode==="parallel"?["mt","lxx"]:[mode])){
  const entries=chapterCards().flatMap(card=>(cardData.get(card)[tr==="mt"?"hebrew":"greek"]||[]).map(v=>({card,v})));
  if(!entries.length||entries.some(({v})=>!v.layers))continue;
  const column=document.createElement("section"),h=document.createElement("h3");h.textContent=tr==="mt"?"Hebrew MT":"Greek LXX";column.append(h);
  let paragraph=null,previousChapter=null;
  for(const {card,v} of entries){
   const p=nativePosition(v);
   if(!paragraph||p?.chapter!==previousChapter){paragraph=document.createElement("p");column.append(paragraph);previousChapter=p?.chapter}
   else paragraph.append(" ");
   if(showNumbers){const b=document.createElement("button");b.type="button";b.className="compact-inline-number";b.textContent=p?.verse??v.native_reference;b.title=v.native_reference;b.onclick=()=>{view="study";navigate(card)};paragraph.append(b)}
   paragraph.append(document.createTextNode(v.layers.direct.text));
  }
  root.append(column);
 }
 root.classList.toggle("parallel-prose",mode==="parallel");
}


const $=id=>document.getElementById(id);
let corpus=[], picking=false, hits=[], shown=0;
const norm=s=>String(s||'').normalize('NFD').toLowerCase().replace(/\p{M}/gu,'').replace(/ς/g,'σ').trim();

const romanBase=s=>norm(s).replace(/[ʾʿʼ‘’']/gu,'').replace(/ə/g,'e');
const romanKey=s=>{const k=romanBase(s);return k==='yahweh'||k==='yehwah'?'yahwah':k==='adonai'?'adonay':k};
const greekRomanKey=s=>romanBase(s).replace(/ch/g,'kh');
const romanEqual=(a,b,v)=>{const key=tradition(v)==='lxx'?greekRomanKey:romanKey;return Boolean(key(a))&&key(a)===key(b)};
const words=s=>norm(s).match(/[\p{L}\p{N}]+(?:[ʾʿ’'][\p{L}\p{N}]+)*/gu)||[];
const components=v=>v.source_tokens.flatMap(w=>w.components?.length?w.components:[w]).filter(w=>w.language);
const tradition=v=>v.id.split('/')[0];
const linked=(v,id)=>components(v).filter(w=>w.id===id||w.parent_id===id||v.edges.some(e=>e.target_ids.includes(id)&&e.source_ids.includes(w.id)));
const glossary={"Grammar":"How words are formed and work together in a sentence. The overlays show selected properties of the original Greek words.","Word type":"The job a word performs: for example, a noun names something and a verb expresses an action or state.","Tense":"The verb form indicates how an action or state is presented (aspect), and often its time in the indicative. Time is not determined by tense alone.","Voice":"Describes how the subject relates to the action: doing it, participating in it, or receiving it.","Mood":"Describes how a verb presents an action, for example as a statement, command, or possibility. Infinitives and participles are nonfinite forms grouped here for convenience.","Case":"A noun or related word changes form to indicate its grammatical relationship to other words.","Number":"Whether the word refers to one (singular) or more than one (plural).","Gender":"A grammatical classification (masculine, feminine, neuter). It does not necessarily describe biological sex.","Person":"Indicates whether the speaker (first), the person addressed (second), or someone or something else (third) is involved.","Present":"Typically views an action or state from within, often as ongoing or habitual. In the indicative it commonly refers to present time.","Imperfect":"An indicative form typically viewing a past action or state as ongoing, repeated, or in progress.","Future":"Typically presents an action or state as future. Its precise force depends on context.","Aorist":"Typically presents an action as a whole, without focusing on its internal progress. In the indicative it normally refers to past time. It does not inherently mean once-for-all.","Perfect":"Often presents a state or result associated with a prior action; the exact emphasis depends on the verb and context.","Pluperfect":"Often presents a past state or result associated with an earlier action.","Active":"The subject typically performs the action or is described by the verb: for example, God loved the world (John 3:16).","Middle":"The subject participates in or is involved in the action in a way expressed by the verb. It need not mean doing something to oneself.","Passive":"The subject typically receives or undergoes the action: for example, Jesus was baptized (Matthew 3:16).","Middle/passive":"The same Greek form can represent middle or passive voice; context may distinguish them.","Middle deponent":"Traditional label for a verb with middle forms often translated with an active English expression.","Passive deponent":"Traditional label for a verb with passive forms often translated with an active English expression.","Middle/passive deponent":"Traditional label for a verb with middle or passive forms often translated with an active English expression.","Indicative":"Normally presents an assertion or question, rather than a command or wish. Example: God loved the world (John 3:16).","Subjunctive":"Often appears in purpose clauses, conditions, exhortations, and other contexts involving potential or intended action. Example: that you love one another (John 13:34).","Imperative":"Typically expresses a command, request, or instruction. Example: love your enemies (Matthew 5:44).","Optative":"Can express a wish or possibility; uncommon in the New Testament. Example: may the God of hope fill you (Romans 15:13).","Infinitive":"A nonfinite verb form often translated with 'to', as in 'to love'. It can serve several grammatical roles.","Participle":"A nonfinite verb form with verbal and adjectival properties, often translated with an English -ing word or a relative clause.","Nominative":"Frequently marks the subject of a clause or a noun describing the subject.","Genitive":"Often expresses a relationship, such as possession, source, or description. English 'of' is a common but not universal equivalent.","Dative":"Often marks a recipient, means, location, or other relationship, depending on context.","Accusative":"Frequently marks the direct object, but has other uses including extent and direction.","Vocative":"Used in direct address, as when speaking to someone by name or title.","Singular":"Grammatical number referring to one.","Plural":"Grammatical number referring to more than one.","Masculine":"A grammatical gender category; it does not necessarily imply male sex.","Feminine":"A grammatical gender category; it does not necessarily imply female sex.","Neuter":"A grammatical gender category distinct from masculine and feminine.","First person":"The speaker or writer: I or we.","Second person":"The person or people being addressed: you.","Third person":"Someone or something being spoken about: he, she, it, or they.","Noun":"Names a person, place, object, idea, or other entity.","Verb":"Expresses an action, occurrence, or state.","Adjective":"Describes or qualifies a noun; it can also stand in place of a noun.","Article":"A word such as the Greek definite article, often translated 'the'. Its use does not always correspond to English.","Pronoun":"A word that stands for or refers to a person or thing.","Personal pronoun":"A pronoun identifying grammatical persons, such as I, you, or they.","Relative pronoun":"Introduces a clause relating to another word, such as who or which.","Demonstrative pronoun":"Points to someone or something, such as this or that.","Interrogative pronoun":"Asks a question, such as who or what.","Indefinite pronoun":"Refers nonspecifically to someone or something.","Reflexive pronoun":"Refers back to the subject, such as himself.","Possessive pronoun":"Expresses possession or relationship, such as mine.","Reciprocal pronoun":"Expresses a mutual relationship, such as one another.","Adverb":"Modifies a verb, adjective, another adverb, or sometimes a clause.","Preposition":"Introduces a relationship such as location, direction, means, or association.","Conjunction":"Connects words, phrases, or clauses, such as and or because.","Particle":"A small function word that can express negation, emphasis, connection, or other nuances.","Conditional particle":"A function word involved in expressing a condition.","Interjection":"A word expressing an exclamation or reaction.","Other":"A source grammatical category outside the main word-type groups.","Hebrew word":"A Hebrew expression appearing within the Greek text.","Aramaic word":"An Aramaic expression appearing within the Greek text.","Unspecified":"The source code does not identify a more specific grammatical property.","Stem":"A Hebrew or Aramaic verb pattern that often changes the meaning or voice of its root.","Qal":"The basic Hebrew verb stem, often active.","Niphal":"Often passive, middle or reflexive relative to Qal.","Piel":"Often expresses a factitive, intensive or other derived meaning; context matters.","Pual":"Often the passive counterpart of Piel.","Hiphil":"Often expresses causation or a related derived meaning.","Hophal":"Often the passive counterpart of Hiphil.","Hithpael":"Often reflexive or reciprocal, but usage varies.","Peal":"The basic Biblical Aramaic verb stem.","Pael":"An Aramaic derived stem, often factitive or intensive.","Aphel":"An Aramaic derived stem, often causative.","Conjugation":"Hebrew and Aramaic verb forms express combinations of aspect, time, modality and discourse function. They do not correspond directly to Greek tenses.","Perfect (qatal)":"A suffix-conjugated Semitic verb form, often presenting an action as complete or a state. Context matters.","Imperfect (yiqtol)":"A prefix-conjugated Semitic verb form, often expressing incomplete, future, habitual or modal action.","Sequential imperfect":"A Hebrew narrative form often advancing a sequence of past events (wayyiqtol).","Sequential perfect":"A Hebrew form often used in sequences, especially instructions and future contexts (weqatal).","State":"A Semitic noun or adjective form, often absolute or construct.","Absolute":"The ordinary independent noun form.","Construct":"A noun form linked to a following noun, often expressing an 'of' relationship.","Determined":"An Aramaic noun state often associated with definiteness.","Dual":"Grammatical number typically referring to two.","Strong's / lemma":"A dictionary identity, not an individual inflected occurrence. Hebrew entries use OSHB identifiers; Greek entries use the draft's Greek lemmas."};
const palette=['#1557a5','#ad273b','#08775b','#8052a5','#a04c14','#006d80','#8a6500','#9a386e','#65666d','#525d67'],dark=['#8bbcff','#ff939c','#73e0b5','#cba5ff','#ffb17a','#69dce8','#efd075','#f6a0d0','#bfc3ca','#b3c3d1'];
const maps={pos:{N:'Noun',V:'Verb',A:'Adjective',ART:'Article',T:'Particle',P:'Pronoun',R:'Preposition',PREP:'Preposition',C:'Conjunction',CONJ:'Conjunction',ADV:'Adverb',D:'Adverb',S:'Suffix',I:'Interjection'},case:{NOM:'Nominative',GEN:'Genitive',DAT:'Dative',ACC:'Accusative',VOC:'Vocative'},tense:{PRES:'Present',IMPF:'Imperfect',FUT:'Future',AOR:'Aorist',PERF:'Perfect',PLUP:'Pluperfect'},voice:{ACT:'Active',MID:'Middle',PASS:'Passive',MP:'Middle/passive'},mood:{IND:'Indicative',SUBJ:'Subjunctive',IMP:'Imperative',OPT:'Optative',INF:'Infinitive',PTCP:'Participle',PART:'Participle'},number:{SG:'Singular',PL:'Plural',DU:'Dual',s:'Singular',p:'Plural',d:'Dual'},gender:{M:'Masculine',F:'Feminine',N:'Neuter',m:'Masculine',f:'Feminine',c:'Common',b:'Both'},state:{a:'Absolute',c:'Construct',d:'Determined'}};
const stemsH={q:'Qal',N:'Niphal',p:'Piel',P:'Pual',h:'Hiphil',H:'Hophal',t:'Hithpael'},stemsA={q:'Peal',p:'Pael',h:'Aphel'};
const conjugations={p:'Perfect (qatal)',i:'Imperfect (yiqtol)',w:'Sequential imperfect',q:'Sequential perfect',v:'Imperative',r:'Participle',s:'Participle',a:'Infinitive',c:'Infinitive',j:'Jussive',h:'Cohortative'};
function parse(w){
 const raw=String(w.morphology||''),r={};if(!raw)return r;
 if(w.language==='grc'){
  const parts=raw.split('.');r.pos=maps.pos[parts[0]];
  for(const k of ['case','tense','voice','mood','number','gender'])for(const part of parts.slice(1)){if(maps[k][part])r[k]=maps[k][part];if(k==='number'&&/^[123](SG|PL)$/.test(part))r[k]=maps.number[part.slice(1)];}
 }else{
  const p=raw[0];r.pos=maps.pos[p];if(p==='T'&&raw[1]==='d')r.pos='Article';
  if(p==='V'){r.stem=(w.language==='arc'?stemsA:stemsH)[raw[1]];r.conjugation=conjugations[raw[2]];if(raw.length>=6&&/^[123]$/.test(raw[3])){r.gender=maps.gender[raw[4]];r.number=maps.number[raw[5]]}else if(raw[2]==='r'||raw[2]==='s'){r.gender=maps.gender[raw[3]];r.number=maps.number[raw[4]];r.state=maps.state[raw[5]]}}
  else if(['N','A'].includes(p)){r.gender=maps.gender[raw[2]];r.number=maps.number[raw[3]];r.state=maps.state[raw[4]]}
  else if(['P','S'].includes(p)){r.gender=maps.gender[raw[3]];r.number=maps.number[raw[4]]}
 }
 return r;
}
const pop=document.createElement('div');pop.className='grammar-pop';pop.id='grammar-popup';pop.hidden=true;pop.setAttribute('role','tooltip');document.body.append(pop);let anchor=null,pin=false;
function help(label){const s=document.createElement('span');s.textContent=label;if(glossary[label]){s.className='grammar-help-term';s.dataset.help=label;s.tabIndex=0}return s}
function hideHelp(){if(anchor)anchor.removeAttribute('aria-describedby');anchor=null;pin=false;pop.hidden=true}
function showHelp(el,p=false){hideHelp();anchor=el;pin=p;el.setAttribute('aria-describedby',pop.id);pop.textContent=el.dataset.help+': '+glossary[el.dataset.help];pop.hidden=false;const r=el.getBoundingClientRect();pop.style.left=Math.max(8,Math.min(r.left,innerWidth-pop.offsetWidth-8))+'px';pop.style.top=Math.max(8,r.bottom+8+pop.offsetHeight<innerHeight?r.bottom+8:r.top-pop.offsetHeight-8)+'px'}
document.addEventListener('pointerover',e=>{const el=e.target.closest?.('[data-help]');if(el&&!pin&&e.pointerType!=='touch')showHelp(el)});
document.addEventListener('pointerout',e=>{if(!pin&&anchor&&e.target.closest?.('[data-help]')===anchor&&!anchor.contains(e.relatedTarget))hideHelp()});
document.addEventListener('focusin',e=>{const el=e.target.closest?.('[data-help]');if(el&&!pin)showHelp(el)});
document.addEventListener('focusout',e=>{if(!pin&&anchor===e.target)hideHelp()});
document.addEventListener('click',e=>{const el=e.target.closest?.('[data-help]');if(el){if(pin&&anchor===el)hideHelp();else showHelp(el,true)}else hideHelp()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){hideHelp();setPicking(false)}else if(['Enter',' '].includes(e.key)&&e.target.dataset.help){e.preventDefault();showHelp(e.target,true)}});
window.addEventListener('scroll',hideHelp,true);window.addEventListener('resize',hideHelp);
for(const k of ['Word type','Tense','Voice','Mood','Case','Number','Gender','Stem','Conjugation','State',...new Set(Object.values(maps).flatMap(m=>Object.values(m)).concat(Object.values(stemsH),Object.values(stemsA),Object.values(conjugations)))])$('grammar-terms').append(help(k));
function typography(){
 const families={noto:'"Noto Serif",Georgia,serif',georgia:'Georgia,serif',sans:'"Noto Sans",system-ui,sans-serif',mono:'"DejaVu Sans Mono",monospace',sblh:'"SBL Hebrew","Noto Serif Hebrew",serif',gentium:'"Gentium Plus","Noto Serif",serif',sblg:'"SBL Greek","Noto Serif",serif'};
 let prefs={};try{prefs=JSON.parse(localStorage.getItem('dgt-ot-fonts')||'{}')}catch{}
 function apply(){for(const k of ['hebrew','greek','english']){const f=$(k+'-font'),s=$(k+'-size');f.value=[...f.options].some(o=>o.value===prefs[k+'Font'])?prefs[k+'Font']:'default';s.value=Number.isFinite(Number(prefs[k+'Size']))?Math.min(175,Math.max(75,Number(prefs[k+'Size']))):100;$(k+'-size-value').textContent=s.value+'%';if(f.value==='default')document.documentElement.style.removeProperty('--'+k+'-font');else document.documentElement.style.setProperty('--'+k+'-font',families[f.value]+(k==='hebrew'?', "Noto Serif Hebrew", serif':''));document.documentElement.style.setProperty('--'+k+'-scale',Number(s.value)/100)}}
 for(const k of ['hebrew','greek','english'])for(const [suffix,field] of [['font','Font'],['size','Size']])$(k+'-'+suffix).addEventListener('input',e=>{prefs[k+field]=e.target.value;apply();try{localStorage.setItem('dgt-ot-fonts',JSON.stringify(prefs))}catch{}});
 $('reset-fonts').onclick=()=>{prefs={};apply();try{localStorage.removeItem('dgt-ot-fonts')}catch{}};apply();
}
function setPicking(on){if(on)closeQuickWord();picking=on;document.body.classList.toggle('picking',on);$('pick-word').setAttribute('aria-pressed',String(on));$('pick-word').textContent=on?'Cancel picking':'Pick a word from a verse'}
function renderWordInfo(v,item,area,onFind){
 area.replaceChildren();const heading=document.createElement('strong');heading.textContent=item.surface+' · '+referenceLabel(v);area.append(heading);
 const links=linked(v,item.id);
 for(const w of links){
  const entry=document.createElement('div');entry.className='word-detail-entry';
  const p=document.createElement('p');const roman=(v.layers.transliteration.tokens||[]).filter(t=>v.edges.some(e=>e.target_layer==='transliteration'&&e.source_ids.includes(w.id)&&e.target_ids.includes(t.id))).map(t=>t.surface).join(' ');
  const source=document.createElement('bdi');source.lang=w.language;source.textContent=w.surface;
  const strong=String(w.lemma_id||'').match(/^oshb:(\d+)([a-z]?)$/i);
  const identity=strong?"Strong’s H"+Number(strong[1])+(strong[2]?" (source variant "+strong[2]+")":""):w.lemma_id?.startsWith('pilot-grc:')?'Lemma: '+w.lemma_id.slice('pilot-grc:'.length):w.lemma_id||'No lexical ID';
  p.append(source,roman?' ('+roman+')':'',' · ',strong?strongLink(hebrewId(w.lemma_id),identity):identity,' · ');
  if(strong)p.append(stepLink(hebrewId(w.lemma_id),'OHB'),' · ');
  for(const [i,label] of Object.values(parse(w)).filter(Boolean).entries()){if(i)p.append(' · ');p.append(help(label))}
  p.append(' ['+(w.morphology||'no morphology')+']');entry.append(p);
  const actions=document.createElement('div');actions.className='word-detail-actions';
  const add=(label,value,mode)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>onFind(value,mode);actions.append(b)};
  add('Find this exact word',w.surface,'original');
  if(w.lemma_id)add('Find all related forms',w.lemma_id,'lemma');
  entry.append(actions);area.append(entry);
  if(w.lemma_id){const dict=document.createElement('section');dict.className='word-lexicon';dict.textContent='Loading dictionary…';entry.append(dict);void renderDictionary(w,dict)}
 }
 if(!links.length)area.append(document.createTextNode(' · No direct source link.'));
}
function wordSearch(v,value,kind){
 $('word-study').open=true;$('search-tradition').value=tradition(v);$('word-query').value=value;$('search-kind').value=kind;
 search();$('word-study').scrollIntoView({block:'start'});
}
function selectWord(v,item){
 setPicking(false);const direct=components(v).find(w=>w.id===item.id);
 const kind=direct?'original':item.id.includes('/transliteration/')?'transliteration':item.id.includes('/literal/')?'literal':'direct';
 renderWordInfo(v,item,$('selected-word'),(value,mode)=>wordSearch(v,value,mode));
 wordSearch(v,item.surface,kind);
}
// Same mouse / touchscreen contract as the NT reader, using native occurrence IDs.
const quickBox=document.createElement('aside');quickBox.id='quickWordInfo';quickBox.hidden=true;quickBox.setAttribute('role','region');quickBox.setAttribute('aria-label','Quick word information');
const quickHead=document.createElement('div');quickHead.className='quick-word-head';
const quickTitle=document.createElement('strong');quickTitle.textContent='Word information';
const quickClose=document.createElement('button');quickClose.type='button';quickClose.textContent='Close';
const quickBody=document.createElement('div');quickBody.setAttribute('aria-live','polite');
quickHead.append(quickTitle,quickClose);quickBox.append(quickHead,quickBody);document.body.append(quickBox);
let quickSelection=null;
function closeQuickWord(){
 if(quickSelection)quickSelection.clear();quickSelection=null;quickBox.hidden=true;quickBody.replaceChildren();hideHelp();
}
function positionQuickWord(){
 if(quickBox.hidden||!quickSelection?.button.isConnected)return;
 if(quickBox.classList.contains('quick-word-touch')||innerWidth<600){quickBox.style.left='';quickBox.style.top='';return}
 const r=quickSelection.button.getBoundingClientRect(),w=quickBox.offsetWidth,h=quickBox.offsetHeight;
 quickBox.style.left=Math.max(8,Math.min(r.left,innerWidth-w-8))+'px';
 quickBox.style.top=Math.max(8,r.bottom+8+h<=innerHeight?r.bottom+8:r.top-h-8)+'px';
}
function openQuickWord(v,item,button,touch){
 quickTitle.textContent='Word information';quickBox.classList.toggle('quick-word-touch',touch);quickBox.hidden=false;
 renderWordInfo(v,item,quickBody,(value,kind)=>{closeQuickWord();$('selected-word').replaceChildren();wordSearch(v,value,kind)});
 positionQuickWord();
}
quickClose.onclick=()=>{closeQuickWord()};
document.addEventListener('click',e=>{
 if(quickSelection&&!quickBox.contains(e.target)&&!e.target.closest?.('.study-card button[data-token]'))closeQuickWord();
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&quickSelection)closeQuickWord()});
window.addEventListener('resize',positionQuickWord);
window.addEventListener('scroll',()=>{if(!quickBox.classList.contains('quick-word-touch'))positionQuickWord()},{passive:true});
// Map consecutive whole-word matches back to exact authored occurrence spans.
function phraseItems(v,k,parts){
 const original=k==="original",text=original?v.source_text:v.layers[k]?.text;
 if(!text)return [];
 const items=original?components(v):v.layers[k].tokens;
 const sequence=[...text.matchAll(/[\p{L}\p{M}\p{N}ʾʿ]+(?:[’'][\p{L}\p{M}\p{N}ʾʿ]+)*/gu)].map(m=>({word:norm(m[0]),start:Array.from(text.slice(0,m.index)).length,end:Array.from(text.slice(0,m.index+m[0].length)).length})).filter(w=>w.word);
 const matches=new Set();
 for(let i=0;i<=sequence.length-parts.length;i++)if(parts.every((w,j)=>k==='transliteration'?romanEqual(w,sequence[i+j].word,v):w===sequence[i+j].word)){
  const a=sequence[i].start,b=sequence[i+parts.length-1].end;
  for(const item of items)if(item.start<b&&item.end>a&&item.kind!=="punctuation")matches.add(item);
 }
 return [...matches];
}
let searchGeneration=0;
function search(){
 const generation=++searchGeneration;
 if(!readerData||readerData.allLoaded()||!$('word-query').value.trim())return searchLoaded();
 $('word-results').replaceChildren();$('word-choices').replaceChildren();$('more-words').hidden=true;
 hits=[];shown=0;
 $('word-status').textContent='Loading remaining books for whole-OT search…';
 return readerData.loadAll().then(()=>{
  if(generation===searchGeneration)searchLoaded();
 }).catch(error=>{if(generation===searchGeneration)$('word-status').textContent='Unable to search the complete draft: '+error.message;});
}
function searchLoaded(){
 const raw=$('word-query').value.trim(),q=norm(raw),mode=$('search-kind').value,tr=$('search-tradition').value;
 hits=[];shown=0;$('word-results').replaceChildren();$('word-choices').replaceChildren();$('more-words').hidden=true;if(!q){$('word-status').textContent='Enter a word or phrase.';return}
 const parts=words(raw);const phrase=parts.length>1&&/\s/.test(raw);if(phrase&&mode==='lemma'){$('word-status').textContent='Dictionary identity search accepts one word or ID. Choose an exact phrase mode.';return}
 for(const v of corpus){if(tr!=='both'&&tradition(v)!==tr)continue;
  const kinds=mode==='auto'?(phrase?['original','transliteration','direct','literal']:['original','transliteration','direct','literal','lemma']):[mode],ids=new Set(),found=[];
  for(const k of kinds){let matched=[];
   if(phrase)matched=phraseItems(v,k,parts);
   else if(k==='original'){matched=v.source_tokens.filter(w=>w.language&&norm(w.surface)===q).flatMap(w=>w.components?.length?w.components:[w]);matched.push(...components(v).filter(w=>norm(w.surface)===q))}
   else if(k==='lemma'){matched=components(v).filter(w=>norm(w.lemma_id)===q||norm(w.lemma_id?.replace(/^[^:]+:/,''))===q)}
   else matched=(v.layers[k]?.tokens||[]).filter(w=>w.kind!=='punctuation'&&(k==='transliteration'?romanEqual(w.surface,q,v):norm(w.surface)===q));
   if(matched.length){found.push(k);for(const w of matched){ids.add(w.id);for(const c of linked(v,w.id))ids.add(c.id)}}
  }
  if(found.length)hits.push({v,ids,found});
 }
 $('word-status').textContent=(phrase?(mode==='transliteration'?'Transliteration phrase · ':'Phrase · '):'')+hits.length+' matching native verses in the available draft (MT: '+hits.filter(h=>tradition(h.v)==='mt').length+', LXX: '+hits.filter(h=>tradition(h.v)==='lxx').length+').';appendResults();
}
function appendResults(){
 for(const {v,ids,found} of hits.slice(shown,shown+40)){
  const li=document.createElement('li'),b=document.createElement('button');b.type='button';b.textContent=v.native_reference+' · '+(tradition(v)==='mt'?'Hebrew MT':'Greek LXX');b.onclick=()=>{const card=cardByVerse.get(v.id);if(card){view='study';$('reading-mode').value=tradition(v);navigate(card)}};li.append(b);
  const source=document.createElement('p');source.dir=tradition(v)==='mt'?'rtl':'ltr';const src=Array.from(v.source_text);let cursor=0;for(const w of components(v)){source.append(src.slice(cursor,w.start).join(''));const el=document.createElement(ids.has(w.id)?'mark':'span');el.textContent=w.surface;source.append(el);cursor=w.end}source.append(src.slice(cursor).join(''));li.append(source);
  for(const k of ['direct',...found.filter(k=>k==='transliteration'||k==='literal')]){const layer=v.layers[k],p=document.createElement('p');let last=0;const chars=Array.from(layer.text);for(const w of layer.tokens){p.append(chars.slice(last,w.start).join(''));const active=ids.has(w.id)||v.edges.some(e=>e.target_ids.includes(w.id)&&e.source_ids.some(id=>ids.has(id)));const el=document.createElement(active?'mark':'span');el.textContent=w.surface;p.append(el);last=w.end}p.append(chars.slice(last).join(''));li.append(p)}
  $('word-results').append(li);
 }shown=Math.min(shown+40,hits.length);$('more-words').hidden=shown>=hits.length;
}
const grammarMode=$('grammar-mode');
const labels={pos:'Word type',case:'Case',tense:'Tense',voice:'Voice',mood:'Mood',number:'Number',gender:'Gender',stem:'Stem',conjugation:'Conjugation',state:'State'};
function updateGrammar(){
 const mode=grammarMode.value,legend=$('grammar-legend');legend.replaceChildren();legend.hidden=mode==='off'||view==='compact';
 document.querySelectorAll('.grammar-colour,.grammar-mood,.grammar-passive').forEach(el=>{el.classList.remove('grammar-colour','grammar-mood','grammar-passive');for(const k of ['--gl','--gd','--ml','--md'])el.style.removeProperty(k)});
 if(legend.hidden)return;
 const channels=mode==='combined'?['tense','mood','voice']:[mode],used=new Map(channels.map(k=>[k,new Set()]));
 const categories=k=>[...new Set(k==='stem'?[...Object.values(stemsH),...Object.values(stemsA)]:k==='conjugation'?Object.values(conjugations):Object.values(maps[k]||{}))];
 function decorate(el,k,val){const i=categories(k).indexOf(val);if(i<0)return;if(mode==='combined'&&k==='voice'){if(val==='Passive')el.classList.add('grammar-passive');return}if(mode==='combined'&&k==='mood'){if(val==='Indicative')return;el.classList.add('grammar-mood');el.style.setProperty('--ml',['#e4e3ff','#f4dfb0','#e0ecfa','#dceee6','#f0dce6','#f0dce6'][Math.max(0,i-1)]||'#e4e3ff');el.style.setProperty('--md',['#39345c','#493c20','#243b55','#25443b','#4c2e43','#4c2e43'][Math.max(0,i-1)]||'#39345c');return}el.classList.add('grammar-colour');el.style.setProperty('--gl',palette[i%palette.length]);el.style.setProperty('--gd',dark[i%dark.length])}
 const byId=new Map(corpus.map(v=>[v.id,v]));
 for(const section of document.querySelectorAll('.study-card:not([hidden]) section[data-verse-id]:not([hidden])')){
  if(section.closest('[data-reading-column]')?.hidden)continue;const v=byId.get(section.dataset.verseId);if(!v)continue;
  for(const el of section.querySelectorAll('.layer-original:not([hidden]) [data-token],.layer-transliteration:not([hidden]) [data-token]')){
   const ws=linked(v,el.dataset.token);for(const k of channels){const vals=new Set(ws.map(w=>mode==='combined'&&w.language!=='grc'?undefined:parse(w)[k]));if(vals.size!==1)continue;const val=[...vals][0];if(!val)continue;decorate(el,k,val);used.get(k).add(val)}
  }
 }
 for(const k of channels){const group=document.createElement('div');group.append(help(labels[k]),': ');for(const val of used.get(k)){const s=help(val);decorate(s,k,val);group.append(s,' ')}if(!used.get(k).size)group.append('No applicable tagged forms.');legend.append(group)}
}
function initExtras(verses){
 corpus=verses;typography();$('pick-word').onclick=()=>{setPicking(!picking);if(picking)document.querySelector('.study-card:not([hidden])')?.scrollIntoView({block:'start'})};$('find-word').onclick=()=>{$('selected-word').replaceChildren();search()};$('word-query').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('selected-word').replaceChildren();search()}});$('more-words').onclick=appendResults;
 try{const saved=localStorage.getItem('dgt-ot-grammar');if([...grammarMode.options].some(o=>o.value===saved))grammarMode.value=saved}catch{}grammarMode.addEventListener('change',()=>{try{localStorage.setItem('dgt-ot-grammar',grammarMode.value)}catch{}updateGrammar()});
}

try {
    readerData = await loadReaderCorpus();
    const { verses, correspondence, language_fixture } = readerData;
    renderPassages(verses, correspondence, language_fixture);
    initExtras(language_fixture && !verses.some(verse => verse.id === language_fixture.id) ? [...verses, language_fixture] : verses);
    initNavigation();
    document.querySelector("#reader-controls").hidden = false;
    document.querySelector("#reader-controls").addEventListener("change", updateControls);
    updateControls();
} catch (error) {
    const errorMessage=document.createElement("p");errorMessage.textContent=`Unable to load the verse data. ${error.message}`;document.querySelector("#passages").append(errorMessage);
}
