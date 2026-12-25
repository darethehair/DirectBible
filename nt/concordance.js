/* Derived concordance; does not modify verse data or hover alignment. */
(() => {
 const panel=document.getElementById('wordStudy');
 const form=panel.querySelector('form'), query=panel.querySelector('#wordQuery'), kind=panel.querySelector('#wordKind');
 const status=panel.querySelector('#wordStatus'), choices=panel.querySelector('#wordChoices'), results=panel.querySelector('#wordResults'), more=panel.querySelector('#wordMore'), back=panel.querySelector('#wordBack');
 const pick=panel.querySelector("#wordPick"), hint=panel.querySelector("#wordPickHint");
 let picking=false;
 const details=panel.querySelector("#wordDetails");
 let selectionGeneration=0;
 let activeMatch=null;
 const chapters=new Map();
 let indexPromise, searchGeneration=0, rows=[], offset=0, origin=null, catalog=null;
 const norm=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/ς/g,'σ').trim();
 const word=s=>norm(s).match(/[^\W\d_]+/u); // Unicode token extraction uses the explicit letter class below.
 const tokens=s=>norm(s).match(/\p{L}+(?:[’']\p{L}+)*/gu)||[];
 function load(){
  if(!indexPromise) indexPromise=fetch('concordance-index.json').then(r=>{if(!r.ok)throw Error('Concordance index unavailable. Open the latest hosted version while online.');return r.json()}).then(d=>{if(d.schema!==4)throw Error('Unsupported concordance index');return d}).catch(e=>{indexPromise=null;throw e});
  return indexPromise;
 }
 let lexiconPromise;
 function loadLexicon(){
  if(!lexiconPromise)lexiconPromise=fetch('nt-lexicon.json').then(r=>{if(!r.ok)throw Error('Lexicon unavailable');return r.json()}).then(d=>{if(d.schema!==1||!d.entries)throw Error('Invalid lexicon');return d.entries}).catch(()=>{lexiconPromise=null;return null});
  return lexiconPromise;
 }
 function externalLink(label,url){const a=document.createElement('a');a.textContent=label;a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a}
 function renderLexicon(code,entries,box){
  box.replaceChildren();
  const rows=entries?.[code];
  if(!rows?.length){box.textContent='Offline dictionary entry unavailable for this exact identifier.';return}
  const attribution=document.createElement('small');attribution.className='lexicon-source';
  attribution.append('Dictionary: STEP Bible · TBESG · ',externalLink('CC BY 4.0','https://creativecommons.org/licenses/by/4.0/'));
  box.append(attribution);
  if(rows.length>1){const p=document.createElement('p');p.className='lexicon-note';p.textContent='Multiple dictionary senses share this identifier; the contextual gloss above is separate.';box.append(p)}
  for(const [sense,lemma,roman,gloss,definition] of rows){
   const p=document.createElement('p');p.className='lexicon-meaning';
   const head=document.createElement('strong');head.textContent=lemma+(roman?' ('+roman+')':'');
   p.append(head,' — '+gloss);box.append(p);
   if(definition){const full=document.createElement('details');full.className='lexicon-definition';const summary=document.createElement('summary');summary.textContent='Full dictionary entry'+(rows.length>1?' · '+sense:'');const body=document.createElement('div');body.textContent=definition;full.append(summary,body);box.append(full)}
  }
 }
 function describeMorph(raw){
  const parts=String(raw||'').split('-'), pos=parts[0];
  const types={V:'Verb',N:'Noun',A:'Adjective',T:'Article',P:'Personal pronoun',R:'Relative pronoun',D:'Demonstrative pronoun',I:'Interrogative pronoun',X:'Indefinite pronoun',F:'Reflexive pronoun',S:'Possessive pronoun',C:'Reciprocal pronoun',ADV:'Adverb',CONJ:'Conjunction',PREP:'Preposition',PRT:'Particle',COND:'Conditional particle',HEB:'Hebrew word',ARAM:'Aramaic word',INJ:'Interjection'};
  const tense={P:'Present',I:'Imperfect',F:'Future',A:'Aorist',R:'Perfect',L:'Pluperfect',X:'Unspecified'};
  const voice={A:'Active',M:'Middle',P:'Passive',E:'Middle/passive',D:'Middle deponent',O:'Passive deponent',N:'Middle/passive deponent'};
  const mood={I:'Indicative',S:'Subjunctive',O:'Optative',M:'Imperative',N:'Infinitive',P:'Participle'};
  const cases={N:'Nominative',G:'Genitive',D:'Dative',A:'Accusative',V:'Vocative'};
  const nums={S:'Singular',P:'Plural'}, genders={M:'Masculine',F:'Feminine',N:'Neuter'};
  const out=types[pos]?[types[pos]]:[];
  const cng=s=>{if(/^[NGDAV][SP][MFN]?$/.test(s)){out.push(cases[s[0]],nums[s[1]]);if(s[2])out.push(genders[s[2]]);return true}return false};
  if(pos==='V'){
   const m=parts[1]||'';
   if(m.length===3&&tense[m[0]]&&voice[m[1]]&&mood[m[2]]){
    out.push(tense[m[0]],voice[m[1]],mood[m[2]]);
    const tail=parts[2]||'';
    if(/^[123][SP]$/.test(tail))out.push(({1:'First',2:'Second',3:'Third'})[tail[0]]+' person',nums[tail[1]]);
    else cng(tail);
   }
  }else if(['N','A','T','P','R','D','I','X','F','S','C'].includes(pos)){
   const s=parts[1]||'';
   if(!cng(s)&&/^[123][NGDAV][SP][MFN]?$/.test(s)){out.push(({1:'First',2:'Second',3:'Third'})[s[0]]+' person');cng(s.slice(1))}
  }
  return out.join(' · ');
 }

 const grammarGlossary={"Grammar":"How words are formed and work together in a sentence. The overlays show selected properties of the original Greek words.","Word type":"The job a word performs: for example, a noun names something and a verb expresses an action or state.","Tense":"The verb form indicates how an action or state is presented (aspect), and often its time in the indicative. Time is not determined by tense alone.","Voice":"Describes how the subject relates to the action: doing it, participating in it, or receiving it.","Mood":"Describes how a verb presents an action, for example as a statement, command, or possibility. Infinitives and participles are nonfinite forms grouped here for convenience.","Case":"A noun or related word changes form to indicate its grammatical relationship to other words.","Number":"Whether the word refers to one (singular) or more than one (plural).","Gender":"A grammatical classification (masculine, feminine, neuter). It does not necessarily describe biological sex.","Person":"Indicates whether the speaker (first), the person addressed (second), or someone or something else (third) is involved.","Present":"Typically views an action or state from within, often as ongoing or habitual. In the indicative it commonly refers to present time.","Imperfect":"An indicative form typically viewing a past action or state as ongoing, repeated, or in progress.","Future":"Typically presents an action or state as future. Its precise force depends on context.","Aorist":"Typically presents an action as a whole, without focusing on its internal progress. In the indicative it normally refers to past time. It does not inherently mean once-for-all.","Perfect":"Often presents a state or result associated with a prior action; the exact emphasis depends on the verb and context.","Pluperfect":"Often presents a past state or result associated with an earlier action.","Active":"The subject typically performs the action or is described by the verb: for example, God loved the world (John 3:16).","Middle":"The subject participates in or is involved in the action in a way expressed by the verb. It need not mean doing something to oneself.","Passive":"The subject typically receives or undergoes the action: for example, Jesus was baptized (Matthew 3:16).","Middle/passive":"The same Greek form can represent middle or passive voice; context may distinguish them.","Middle deponent":"Traditional label for a verb with middle forms often translated with an active English expression.","Passive deponent":"Traditional label for a verb with passive forms often translated with an active English expression.","Middle/passive deponent":"Traditional label for a verb with middle or passive forms often translated with an active English expression.","Indicative":"Normally presents an assertion or question, rather than a command or wish. Example: God loved the world (John 3:16).","Subjunctive":"Often appears in purpose clauses, conditions, exhortations, and other contexts involving potential or intended action. Example: that you love one another (John 13:34).","Imperative":"Typically expresses a command, request, or instruction. Example: love your enemies (Matthew 5:44).","Optative":"Can express a wish or possibility; uncommon in the New Testament. Example: may the God of hope fill you (Romans 15:13).","Infinitive":"A nonfinite verb form often translated with 'to', as in 'to love'. It can serve several grammatical roles.","Participle":"A nonfinite verb form with verbal and adjectival properties, often translated with an English -ing word or a relative clause.","Nominative":"Frequently marks the subject of a clause or a noun describing the subject.","Genitive":"Often expresses a relationship, such as possession, source, or description. English 'of' is a common but not universal equivalent.","Dative":"Often marks a recipient, means, location, or other relationship, depending on context.","Accusative":"Frequently marks the direct object, but has other uses including extent and direction.","Vocative":"Used in direct address, as when speaking to someone by name or title.","Singular":"Grammatical number referring to one.","Plural":"Grammatical number referring to more than one.","Masculine":"A grammatical gender category; it does not necessarily imply male sex.","Feminine":"A grammatical gender category; it does not necessarily imply female sex.","Neuter":"A grammatical gender category distinct from masculine and feminine.","First person":"The speaker or writer: I or we.","Second person":"The person or people being addressed: you.","Third person":"Someone or something being spoken about: he, she, it, or they.","Noun":"Names a person, place, object, idea, or other entity.","Verb":"Expresses an action, occurrence, or state.","Adjective":"Describes or qualifies a noun; it can also stand in place of a noun.","Article":"A word such as the Greek definite article, often translated 'the'. Its use does not always correspond to English.","Pronoun":"A word that stands for or refers to a person or thing.","Personal pronoun":"A pronoun identifying grammatical persons, such as I, you, or they.","Relative pronoun":"Introduces a clause relating to another word, such as who or which.","Demonstrative pronoun":"Points to someone or something, such as this or that.","Interrogative pronoun":"Asks a question, such as who or what.","Indefinite pronoun":"Refers nonspecifically to someone or something.","Reflexive pronoun":"Refers back to the subject, such as himself.","Possessive pronoun":"Expresses possession or relationship, such as mine.","Reciprocal pronoun":"Expresses a mutual relationship, such as one another.","Adverb":"Modifies a verb, adjective, another adverb, or sometimes a clause.","Preposition":"Introduces a relationship such as location, direction, means, or association.","Conjunction":"Connects words, phrases, or clauses, such as and or because.","Particle":"A small function word that can express negation, emphasis, connection, or other nuances.","Conditional particle":"A function word involved in expressing a condition.","Interjection":"A word expressing an exclamation or reaction.","Other":"A source grammatical category outside the main word-type groups.","Hebrew word":"A Hebrew expression appearing within the Greek text.","Aramaic word":"An Aramaic expression appearing within the Greek text.","Unspecified":"The source code does not identify a more specific grammatical property."};
 const popup=document.createElement('div');popup.id='grammarHelpPopup';popup.setAttribute('role','tooltip');popup.hidden=true;document.body.append(popup);
 let helpAnchor=null,pinnedHelp=false;
 function helpTerm(el,key){if(Object.hasOwn(grammarGlossary,key)){el.dataset.grammarHelp=key;el.tabIndex=0;el.classList.add('grammar-help-term')};return el}
 function helpWord(key){const el=document.createElement('span');el.textContent=key;return helpTerm(el,key)}
 function hideHelp(){if(helpAnchor)helpAnchor.removeAttribute('aria-describedby');helpAnchor=null;pinnedHelp=false;popup.hidden=true}
 function showHelp(el,pin=false){const key=el?.dataset.grammarHelp;if(!Object.hasOwn(grammarGlossary,key))return;hideHelp();helpAnchor=el;pinnedHelp=pin;el.setAttribute('aria-describedby',popup.id);popup.replaceChildren();const title=document.createElement('strong');title.textContent=key;const body=document.createElement('p');body.textContent=grammarGlossary[key];popup.append(title,body);popup.hidden=false;const r=el.getBoundingClientRect(), w=popup.offsetWidth,h=popup.offsetHeight;popup.style.left=Math.max(8,Math.min(r.left,innerWidth-w-8))+'px';popup.style.top=Math.max(8,r.bottom+8+h<=innerHeight?r.bottom+8:r.top-h-8)+'px'}
 const glossaryRoot=document.getElementById('grammarHelpTerms');
 for(const key of ['Word type','Tense','Voice','Mood','Case','Number','Gender','Person','Present','Imperfect','Future','Aorist','Perfect','Pluperfect','Active','Middle','Passive','Middle/passive','Indicative','Subjunctive','Imperative','Optative','Infinitive','Participle','Nominative','Genitive','Dative','Accusative','Vocative','Singular','Plural','Masculine','Feminine','Neuter','First person','Second person','Third person','Noun','Verb','Adjective','Article','Pronoun','Adverb','Preposition','Conjunction','Particle'])glossaryRoot.append(helpWord(key));
 const targetOf=e=>e.target.closest?.('[data-grammar-help]');
 document.addEventListener('pointerover',e=>{const el=targetOf(e);if(el&&e.pointerType!=='touch'&&!pinnedHelp&&el!==helpAnchor)showHelp(el)});
 document.addEventListener('pointerout',e=>{if(!pinnedHelp&&helpAnchor&&targetOf(e)===helpAnchor&&!helpAnchor.contains(e.relatedTarget))hideHelp()});
 document.addEventListener('focusin',e=>{const el=targetOf(e);if(el&&!pinnedHelp)showHelp(el)});
 document.addEventListener('focusout',e=>{if(!pinnedHelp&&targetOf(e)===helpAnchor)hideHelp()});
 document.addEventListener('click',e=>{const el=targetOf(e);if(el){e.preventDefault();if(pinnedHelp&&helpAnchor===el)hideHelp();else showHelp(el,true)}else if(helpAnchor)hideHelp()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&helpAnchor)hideHelp();else if(['Enter',' '].includes(e.key)&&targetOf(e)){e.preventDefault();const el=targetOf(e);if(pinnedHelp&&helpAnchor===el)hideHelp();else showHelp(el,true)}});
 window.addEventListener('resize',hideHelp);window.addEventListener('scroll',hideHelp,true);

 function clearDetails(){hideHelp();++selectionGeneration;details.replaceChildren();details.hidden=true}
 async function showDetails(slug,ch,v,sourceIds,target=details,onFind=null){
  const gen=target===details?++selectionGeneration:++quickGeneration;
  const current=()=>gen===(target===details?selectionGeneration:quickGeneration);target.replaceChildren();target.hidden=false;
  target.textContent='Loading word information…';
  try{
   const [d,chapter]=await Promise.all([load(),getChapter(slug,ch)]);
   if(!current())return;
   const i=d.refs.findIndex(r=>r[0]===slug&&r[1]===ch&&r[2]===v);
   const verse=chapter.verses.find(x=>x.v===v),a=verse?.alignment||{};
   target.replaceChildren();
   const heading=document.createElement('strong');heading.textContent='Selected word · '+(books.find(b=>b.slug===slug)?.name||slug)+' '+ch+':'+v;target.append(heading);
   let count=0;const selectedPositions=[],lexiconSlots=[];
   for(const [pos,item] of (a.greek||[]).entries()){
    if(!(item.ids||[]).some(id=>sourceIds.includes(id)))continue;
    selectedPositions.push(pos);
    const m=d.morphology[i]?.[pos], line=document.createElement('div');line.className='word-detail-entry';
    const title=document.createElement('strong');title.textContent=item.text;
    const roman=(a.translit||[]).filter(r=>(r.ids||[]).some(id=>(item.ids||[]).includes(id))).map(r=>r.text).join(' ');
    if(roman)title.textContent+=' ('+roman+')';
    line.append(title);
    if(m){
     const [code,raw,gloss]=m;
     const info=document.createElement('p');const strong=String(code).match(/^G(\d+)([A-Z]?)$/i);
     const label=strong?"Strong’s G"+Number(strong[1])+(strong[2]?" (source variant "+strong[2]+")":""):code;
     if(strong&&Number(strong[1])>=1&&Number(strong[1])<=5624){info.append(externalLink(label,'https://biblehub.com/greek/'+Number(strong[1])+'.htm'))}else info.append(label);
     if(strong){const stepCode='G'+strong[1].padStart(4,'0')+(strong[2]||'');info.append(' · ',externalLink('STEP Bible word study','https://www.stepbible.org/?q='+encodeURIComponent('version=SBLG|strong='+stepCode)+'&skipwelcome'))}
     if(gloss)info.append(' — '+gloss);line.append(info);
     const gram=document.createElement('p');const terms=(describeMorph(raw)||'Grammar not decoded').split(' · ');terms.forEach((term,i)=>{if(i)gram.append(document.createTextNode(' · '));gram.append(helpWord(term))});if(raw)gram.append(document.createTextNode(' ['+raw+']'));line.append(gram);
    }else{const info=document.createElement('p');info.textContent='Verified lexical/grammar metadata unavailable for this occurrence.';line.append(info)}
    const actions=document.createElement('div');actions.className='word-detail-actions';
    const find=(value,mode)=>{if(onFind)onFind(value,mode);else{query.value=value;kind.value=mode;void search()}};
    const add=(label,value,mode)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>find(value,mode);actions.append(b)};
    add('Find this exact word',item.text,'greek');
    if(m?.[0])add('Find all related forms',m[0],'lexical');
    line.append(actions);
    if(m?.[0]){const dict=document.createElement('section');dict.className='word-lexicon';dict.textContent='Loading dictionary…';line.append(dict);lexiconSlots.push([m[0],dict])}
    target.append(line);count++;
   }
   if(!count){const p=document.createElement('p');p.textContent='No direct Greek word link for this selection.';target.append(p)}
   if(lexiconSlots.length)void loadLexicon().then(entries=>{if(current())for(const [code,box] of lexiconSlots)renderLexicon(code,entries,box)});
   const ref=[slug,ch,v].join('.');
   const places=await wordGeography(ref,selectedPositions);
   if(!current())return;
   if(places.length){
    const actions=document.createElement('div');actions.className='word-detail-actions';
    for(const place of places){
     const b=document.createElement('button');b.type='button';b.textContent='Show map: '+place.name;b.dataset.mapPlace=place.id;
     b.onclick=()=>{if(target===quickBody)closeQuick();openWordGeography(ref,place)};
     actions.append(b);
    }
    if(target===quickBody){quickMapActions.replaceChildren(...actions.children);quickMapActions.hidden=false}
    else target.append(actions);
   }
  }catch(e){if(current())target.textContent='Word information unavailable: '+e.message}
 }
 function phraseStarts(seq,parts){
  const starts=[];for(let i=0;i<=seq.length-parts.length;i++)if(parts.every((w,j)=>seq[i+j]===w))starts.push(i);return starts;
 }
 function phrasePositions(seq,parts){
  const positions=new Set();for(const i of phraseStarts(seq,parts))for(let j=0;j<parts.length;j++)positions.add(i+j);return positions;
 }
 function phraseRows(d,mode,parts){
  const postings=parts.map(w=>d.indexes[mode][w]||[]).sort((a,b)=>a.length-b.length);
  if(!postings[0]?.length)return [];
  const others=postings.slice(1).map(p=>new Set(p.map(r=>r[0])));
  const rows=[];
  for(const [i] of postings[0]){
   if(!others.every(s=>s.has(i)))continue;
   const seq=mode==='english'?tokens(d.refs[i][3]):d.sequences[i][mode==='greek'?0:1];
   const count=phraseStarts(seq,parts).length;if(count)rows.push([i,count]);
  }
  return rows.sort((a,b)=>a[0]-b[0]);
 }
 function alignedPhraseItems(items,parts){
  const seq=[],owners=[];items.forEach((item,i)=>{for(const w of tokens(item.text)){seq.push(w);owners.push(i)}});
  return new Set([...phrasePositions(seq,parts)].map(i=>owners[i]));
 }
 function highlightText(node,text,key){
  const parts=Array.isArray(key)?key:[key];
  const matches=[...text.matchAll(/\p{L}[\p{L}\p{M}]*(?:[’'][\p{L}\p{M}]+)*/gu)];
  const positions=phrasePositions(matches.map(m=>norm(m[0])),parts);
  let last=0;
  for(const [i,m] of matches.entries()){
   node.append(document.createTextNode(text.slice(last,m.index)));
   if(positions.has(i)){const mark=document.createElement('mark');mark.textContent=m[0];node.append(mark)}
   else node.append(document.createTextNode(m[0]));
   last=m.index+m[0].length;
  }
  node.append(document.createTextNode(text.slice(last)));
 }
 function renderAlignedResult(node,items,matched){
  for(const [i,item] of items.entries()){
   if(matched(i,item)){const mark=document.createElement('mark');mark.textContent=item.text;node.append(mark)}
   else node.append(document.createTextNode(item.text));
   node.append(document.createTextNode(item.after||''));
  }
 }
 function getChapter(slug,ch){
  const key=slug+'/'+ch;
  if(!chapters.has(key))chapters.set(key,fetch('data/'+slug+'/'+String(ch).padStart(2,'0')+'.json').then(r=>{if(!r.ok)throw Error('Chapter unavailable');return r.json()}).catch(e=>{chapters.delete(key);throw e}));
  return chapters.get(key);
 }
 async function originalResult(li,p,i,slug,ch,v,match){
  try{
   const verse=(await getChapter(slug,ch)).verses.find(x=>x.v===v);
   if(!li.isConnected||!verse)return;
   const a=verse.alignment||{}, greek=a.greek||[], roman=a.translit||[];
   const ids=new Set(), positions=new Set(match.mode==='lexical'?(catalog.lexicalPositions[i]?.[match.key]||[]):[]);
   const parts=Array.isArray(match.key)?match.key:[match.key];
   const romanHits=match.mode==='roman'?alignedPhraseItems(roman,parts):new Set();
   if(match.mode==='roman')roman.forEach((item,n)=>{if(romanHits.has(n))for(const id of item.ids||[])ids.add(id)});
   if(match.mode==='greek')for(const n of alignedPhraseItems(greek,parts))positions.add(n);
   greek.forEach((item,n)=>{if(positions.has(n))for(const id of item.ids||[])ids.add(id)});
   const g=document.createElement('p');g.className='word-result-greek';g.lang='grc';
   if(greek.length)renderAlignedResult(g,greek,(n,item)=>positions.has(n)||(item.ids||[]).some(id=>ids.has(id)));
   else if(match.mode==='greek')highlightText(g,verse.greek,match.key);
   else g.textContent=verse.greek;
   li.insertBefore(g,p);
   if(match.mode==='roman'&&roman.length){const r=document.createElement('p');r.className='word-result-roman';renderAlignedResult(r,roman,n=>romanHits.has(n));li.insertBefore(r,p)}
   // Do not infer English links from glosses or broad phrase spans.
   if(a.dgt?.length&&a.dgt.map(x=>x.text+(x.after||'')).join('')===verse.dgt){
    p.replaceChildren();renderAlignedResult(p,a.dgt,(_,item)=>(item.ids||[]).some(id=>ids.has(id)));
   }
  }catch(e){if(li.isConnected){const note=document.createElement('small');note.textContent=' Original-language highlighting unavailable offline.';li.append(note)}}
 }
 function appendPage(){
  const end=Math.min(offset+40,rows.length);
  for(;offset<end;offset++){
   const [i,n]=rows[offset],[slug,ch,v,text]=catalog.refs[i];
   const li=document.createElement('li'), a=document.createElement('a');
   a.href='#'+slug+'.'+ch+'.'+v;a.textContent=(books.find(b=>b.slug===slug)?.name||slug)+' '+ch+':'+v;
   a.addEventListener('click',async e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();if(!origin)origin={slug:state.slug,ch:state.chapter,v:state.verse,mode:state.mode};back.hidden=false;setMode('study',false);await selectBook(slug,ch,v);document.getElementById('verseCard').scrollIntoView({block:'start'})});
   const p=document.createElement('p');const match=activeMatch;if(match?.mode==='english')highlightText(p,text,match.key);else p.textContent=text;
   li.append(a,document.createTextNode(n>1?' ('+n+' occurrences)':''),p);results.append(li);if(match&&match.mode!=="english")void originalResult(li,p,i,slug,ch,v,match);
  }
  more.hidden=offset>=rows.length;
  panel.querySelector('#wordShown').textContent=rows.length?'Showing '+offset.toLocaleString()+' of '+rows.length.toLocaleString()+' matching verses.':'';
 }
 function showRows(found,label,mode,key){
  activeMatch={mode,key};
  rows=found||[];offset=0;results.replaceChildren();panel.querySelector('#wordShown').textContent='';status.textContent=label+' — '+rows.reduce((sum,r)=>sum+r[1],0)+' occurrences in '+rows.length+' verses.';appendPage();
 }
 function romanAlternatives(d,key){
  if(Object.hasOwn(d.indexes.roman,key))return [];
  const simplify=s=>norm(s).replace(/ch/g,'kh');
  return Object.keys(d.indexes.roman).filter(k=>simplify(k)===simplify(key));
 }
 function offerRomanAlternatives(d,key,raw){
  const candidates=romanAlternatives(d,key);
  for(const k of candidates){
   const button=document.createElement('button');button.type='button';
   button.textContent='Transliteration: '+k+' ('+d.indexes.roman[k].length+' verses)';
   button.onclick=()=>showRows(d.indexes.roman[k],raw+' · '+k,'roman',k);choices.append(button);
  }
  return candidates;
 }
 async function search(){
  const generation=++searchGeneration, raw=query.value.trim(), mode=kind.value;
  choices.replaceChildren();results.replaceChildren();panel.querySelector('#wordShown').textContent='';more.hidden=true;rows=[];offset=0;
  if(!raw){status.textContent='Enter a word or lexical ID.';return}
  status.textContent='Loading concordance…';
  try {
   const d=await load();if(generation!==searchGeneration)return;catalog=d;
   const parts=tokens(raw), key=parts.join('');
   if(parts.length>1){
    if(mode==='lexical'){status.textContent='Related inflection searches accept one word or lexical ID. Choose an exact phrase search instead.';return}
    const kinds=mode==='auto'?[['english','Direct English'],['greek','Greek'],['roman','Transliteration']]:[[mode,mode==='english'?'Direct English':mode==='greek'?'Greek':'Transliteration']];
    const options=kinds.map(([k,label])=>({k,label,found:phraseRows(d,k,parts)}));
    const matches=options.filter(o=>o.found.length);
    for(const o of matches){const b=document.createElement('button');b.type='button';b.textContent=o.label+' phrase ('+o.found.length+' verses)';b.onclick=()=>showRows(o.found,raw+' · '+o.label+' phrase',o.k,parts);choices.append(b)}
    if(matches.length){const o=matches[0];showRows(o.found,raw+' · '+o.label+' phrase',o.k,parts)}
    else{showRows([],raw+' · Exact phrase (within a verse)',mode==='auto'?'english':mode,parts);if(mode!=='auto'){const b=document.createElement('button');b.type='button';b.textContent='Try all word types';b.onclick=()=>{kind.value='auto';void search()};choices.append(b)}}
    return;
   }
   if(mode==="auto"){
    if(parts.length===1){
     const options=[["english","Direct English"],["greek","Greek form"],["roman","Transliteration"]].filter(([k])=>Object.hasOwn(d.indexes[k],parts[0]));
     const ids=[...new Set([...(d.greekIds[key]||[]),...(d.romanIds[key]||[])])];
     for(const [k,label] of options){const b=document.createElement("button");b.type="button";b.textContent=label+" ("+d.indexes[k][parts[0]].length+" verses)";b.onclick=()=>{kind.value=k;void search()};choices.append(b)}
     if(ids.length){const b=document.createElement("button");b.type="button";b.textContent="Related Greek inflections";b.onclick=()=>{kind.value="lexical";void search()};choices.append(b)}
     const alternatives=offerRomanAlternatives(d,parts[0],raw);
     if(options.length){const [k,label]=options[0];showRows(d.indexes[k][parts[0]],raw+" · "+label,k,parts[0]);return}
     if(alternatives.length===1){const k=alternatives[0];showRows(d.indexes.roman[k],raw+" · "+k,"roman",k);return}
     if(alternatives.length>1){status.textContent="Choose a matching transliteration spelling.";return}
     if(ids.length){kind.value="lexical";void search();return}
    }
    if(/^G\d{1,4}[A-Z]?$/i.test(raw)){kind.value="lexical";void search();return}
    status.textContent="No matching word found in English, Greek or transliteration.";return;
   }
   if(mode!=='lexical'){
    if(parts.length!==1){status.textContent='Enter one word at a time.';return}
    const found=Object.hasOwn(d.indexes[mode],parts[0])?d.indexes[mode][parts[0]]:[];
    if(mode==='roman'&&!found.length){
     const alternatives=offerRomanAlternatives(d,parts[0],raw);
     if(alternatives.length===1){const k=alternatives[0];showRows(d.indexes.roman[k],raw+' · '+k,'roman',k);return}
     if(alternatives.length>1){status.textContent='Choose a matching transliteration spelling.';return}
    }
    showRows(found,raw,mode,parts[0]);
    if(!found.length){const b=document.createElement("button");b.type="button";b.textContent="Try all word types";b.onclick=()=>{kind.value="auto";void search()};choices.append(b)}
    if((mode==="greek"||mode==="roman")&&(d.greekIds[key]?.length||d.romanIds[key]?.length)){const b=document.createElement("button");b.type="button";b.textContent="Find related Greek inflections";b.onclick=()=>{kind.value="lexical";void search()};choices.append(b)}
    return;
   }
   const code=raw.toUpperCase().match(/^G(\d{1,4})([A-Z]?)$/);
   let ids=[];
   if(code){const base='G'+code[1].padStart(4,'0');ids=Object.keys(d.lexical).filter(x=>code[2]?x.toUpperCase()===base+code[2]:x.toUpperCase()===base||x.toUpperCase().startsWith(base)&&x.length===6)}
   else if(parts.length===1)ids=[...new Set([...(d.greekIds[key]||[]),...(d.romanIds[key]||[])])];
   if(!ids.length){status.textContent='No verified lexical ID for this form. Try exact Greek or transliteration search.';return}
   const coverage=d.coverage, detail=' Lexical matches use verified source tokens only ('+coverage.lexical_tokens.toLocaleString()+' of '+coverage.greek_tokens.toLocaleString()+' Greek alignment tokens indexed).';
   for(const id of ids){
    const info=d.lexical[id],button=document.createElement('button');button.type='button';
    button.textContent=id+' · '+info.forms.slice(0,3).join(', ')+' — '+info.glosses.join(', ');
    button.onclick=()=>{showRows(d.indexes.lexical[id],id,"lexical",id);status.textContent+=detail};choices.append(button);
   }
   if(ids.length===1){showRows(d.indexes.lexical[ids[0]],ids[0],"lexical",ids[0]);status.textContent+=detail}
   else status.textContent='Choose a lexical identifier; distinct identifiers are not automatically merged.'+detail;
  }catch(e){if(generation===searchGeneration)status.textContent=e.message}
 }
 form.addEventListener('submit',e=>{e.preventDefault();clearDetails();void search()});
 more.onclick=appendPage;
 back.onclick=async()=>{if(!origin)return;const o=origin;origin=null;back.hidden=true;if(o.range){await openRange(o.range);return}setMode(o.mode,false);await selectBook(o.slug,o.ch,o.v)};
 function setPicking(on){if(on)closeQuick();picking=on;pick.setAttribute("aria-pressed",String(on));pick.textContent=on?"Cancel picking":"Pick a word from a verse";hint.hidden=!on;document.body.classList.toggle("word-picking",on)}
 pick.onclick=()=>{setPicking(!picking);if(picking){clearDetails();++searchGeneration;rows=[];offset=0;results.replaceChildren();panel.querySelector('#wordShown').textContent='';choices.replaceChildren();status.textContent="";more.hidden=true;back.hidden=true;origin=null;query.value="";kind.value="auto";panel.open=true;clearAlignment();const view=document.querySelector("#studyView:not([hidden]),#chapterView:not([hidden])");if(!view){setMode("study",false)}requestAnimationFrame(()=>{if(!picking)return;if(state.mode==="chapter")scrollToVerse("v"+state.verse,".chapter-toolbar","auto");else document.getElementById("verseCard")?.scrollIntoView({block:"start"})})}};
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&picking)setPicking(false)});
 // Explicit picking leaves ordinary hover and tap unchanged.
 function useToken(el){
  const container=el.closest('#greek,#translit,#english,#literal,.cv-greek,.cv-translit,.cv-dgt,.cv-literal');
  if(!container)return false;
  kind.value=container.matches('#greek,.cv-greek')?'greek':container.matches('#translit,.cv-translit')?'roman':'english';
  const words=tokens(el.textContent);if(words.length!==1)return false;
  const verseEl=el.closest(".chapter-verse");const rr=verseEl?.dataset.rangeKey?.split("/");const slug=rr?.[0]||state.slug,ch=rr?+rr[1]:state.chapter,vn=rr?+rr[2]:verseEl?Number(verseEl.id.slice(1)):state.verse;
  origin={slug,ch,v:vn||state.verse,mode:state.mode,range:state.mode==="range"?rangeLookup:null};back.hidden=false;
  setPicking(false);void showDetails(slug,ch,vn||state.verse,el.classList.contains("phrase-token")?[]:(el.dataset.ids||"").split(",").filter(Boolean));query.value=el.textContent.trim();panel.open=true;panel.scrollIntoView({block:'start'});void search();return true;
 }
 document.addEventListener('contextmenu',e=>{const el=e.target.closest?.('.align-token,.unaligned-token');if(el&&useToken(el))e.preventDefault()});
 document.addEventListener('keydown',e=>{if(e.altKey&&e.key.toLowerCase()==='w'){const el=document.activeElement.closest?.('.align-token,.unaligned-token');if(el&&useToken(el))e.preventDefault()}});
 document.addEventListener('click',e=>{const el=e.target.closest?.('.align-token,.unaligned-token');if((picking||e.shiftKey)&&el){if(useToken(el)){e.preventDefault();e.stopPropagation()}}});


 // Quick word information: mouse click, touch/pen second tap, keyboard Enter/Space.
 // This is a UI-only selection; occurrence IDs and source data are never changed.
 const quickBox=document.createElement('aside');quickBox.id='quickWordInfo';quickBox.hidden=true;
 quickBox.setAttribute('aria-label','Quick word information');quickBox.setAttribute('role','region');
 const quickHead=document.createElement('div');quickHead.className='quick-word-head';
 const quickTitle=document.createElement('strong');quickTitle.textContent='Word information';
 const quickClose=document.createElement('button');quickClose.type='button';quickClose.textContent='Close';
 const quickBody=document.createElement('div');quickBody.className='quick-word-body';quickBody.setAttribute('aria-live','polite');
 const quickMapActions=document.createElement('div');quickMapActions.className='quick-word-map-actions word-detail-actions';quickMapActions.hidden=true;
 quickHead.append(quickTitle,quickClose);quickBox.append(quickHead,quickMapActions,quickBody);document.body.append(quickBox);
 let quickGeneration=0, tapped=null, quickAnchor=null, pressed=null, pinnedElements=[];
 const wordTarget=e=>e.target.closest?.('.align-token');
 function verseContext(el){
  const root=el.closest('.chapter-verse,#verseCard');
  if(!root||root.closest('[hidden]'))return null;
  const rr=root.dataset.rangeKey?.split('/');
  return {root,slug:rr?.[0]||state.slug,ch:rr?+rr[1]:state.chapter,v:rr?+rr[2]:root.id==='verseCard'?state.verse:Number(root.id.slice(1))};
 }
 function unpinWord(){for(const el of pinnedElements)el.classList.remove('word-tap-pinned');pinnedElements=[]}
 function pinWord(el,ctx){
  unpinWord();const ids=(el.dataset.ids||'').split(',').filter(Boolean);
  highlightWithin(ctx.root,ids,el.classList.contains('phrase-token'));
  pinnedElements=[...ctx.root.querySelectorAll('.align-token.active')];
  pinnedElements.forEach(t=>t.classList.add('word-tap-pinned'));
 }
 function closeQuick(clear=true){
  ++quickGeneration;quickBox.hidden=true;quickBody.replaceChildren();quickMapActions.replaceChildren();quickMapActions.hidden=true;quickAnchor=null;
  if(clear){tapped=null;unpinWord();clearAlignment()}
 }
 function positionQuick(){
  if(quickBox.hidden||!quickAnchor?.isConnected)return;
  // Reserve room for the full panel before async metadata changes its height.
  if(quickBox.classList.contains('quick-word-touch')||innerWidth<600){quickBox.style.left='';quickBox.style.top='';return}
  const r=quickAnchor.getBoundingClientRect(),w=quickBox.offsetWidth;
  const reserve=Math.min(innerHeight*.5,400,innerHeight-16);
  quickBox.style.left=Math.max(8,Math.min(r.left,innerWidth-w-8))+'px';
  const y=r.bottom+8+reserve<=innerHeight?r.bottom+8:r.top-reserve-8;
  quickBox.style.top=Math.max(8,Math.min(y,innerHeight-reserve-8))+'px';
 }
 function openQuick(el,ctx,touch){
  closeQuick(false);quickAnchor=el;quickBox.classList.toggle('quick-word-touch',touch);quickBox.hidden=false;
  quickTitle.textContent='Word information · '+el.textContent.trim();
  pinWord(el,ctx);
  const ids=el.classList.contains('phrase-token')?[]:(el.dataset.ids||'').split(',').filter(Boolean);
  void showDetails(ctx.slug,ctx.ch,ctx.v,ids,quickBody,(value,mode)=>{
   closeQuick();clearDetails();origin={slug:ctx.slug,ch:ctx.ch,v:ctx.v,mode:state.mode,range:state.mode==='range'?rangeLookup:null};back.hidden=false;
   query.value=value;kind.value=mode;panel.open=true;panel.scrollIntoView({block:'start'});void search();
  });
  positionQuick();
 }
 quickClose.onclick=()=>{const el=quickAnchor;closeQuick();if(el?.isConnected)el.focus({preventScroll:true})};
 document.addEventListener('pointerdown',e=>{pressed={el:wordTarget(e),type:e.pointerType}},{capture:true});
 document.addEventListener('pointercancel',()=>{pressed=null});
 document.addEventListener('click',e=>{
  const p=pressed;pressed=null;
  if(quickBox.contains(e.target)||e.defaultPrevented||picking||e.shiftKey||e.ctrlKey||e.metaKey||e.altKey)return;
  const el=wordTarget(e),ctx=el&&verseContext(el);
  if(!ctx){if(tapped||quickAnchor)closeQuick();return}
  if(window.getSelection()?.toString())return;
  const type=e.pointerType||(e.detail!==0&&p?.el===el?p.type:'mouse');
  const touch=type==='touch'||type==='pen';
  if(touch&&tapped!==el){closeQuick(false);tapped=el;pinWord(el,ctx);return}
  if(quickAnchor===el&&!quickBox.hidden){closeQuick();return}
  tapped=touch?el:null;openQuick(el,ctx,touch);
 });
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&(tapped||quickAnchor)){closeQuick();return}
  if(picking||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!['Enter',' '].includes(e.key))return;
  const el=wordTarget(e),ctx=el&&verseContext(el);if(ctx){e.preventDefault();el.click()}
 });
 window.addEventListener('resize',positionQuick);
 // Keep the panel fixed while the reader or its own content scrolls; never
 // move its buttons beneath the pointer during native scroll-into-view.
 // Reposition only when opening, after content loads, or on viewport resize.
 function clearStaleQuick(){if((tapped&&!verseContext(tapped))||(quickAnchor&&!verseContext(quickAnchor)))closeQuick()}

 // Grammar overlay: read only the verified per-occurrence morphology index.
 const overlay=document.getElementById('grammarOverlay'), legend=document.getElementById('grammarLegend');
 const palettes={
  pos:{N:'Noun',V:'Verb',A:'Adjective',T:'Article',pron:'Pronoun',ADV:'Adverb',PREP:'Preposition',CONJ:'Conjunction',particle:'Particle',other:'Other'},
  case:{N:'Nominative',G:'Genitive',D:'Dative',A:'Accusative',V:'Vocative'},
  tense:{P:'Present',I:'Imperfect',F:'Future',A:'Aorist',R:'Perfect',L:'Pluperfect'},
  voice:{A:'Active',M:'Middle',P:'Passive',E:'Middle/passive',D:'Middle deponent',O:'Passive deponent',N:'Middle/passive deponent'},
  mood:{I:'Indicative',S:'Subjunctive',M:'Imperative',O:'Optative',N:'Infinitive',P:'Participle'},
  number:{S:'Singular',P:'Plural'},gender:{M:'Masculine',F:'Feminine',N:'Neuter'}
 };
 const light=['#1557a5','#ad273b','#08775b','#65666d','#8052a5','#a04c14','#006d80','#8a6500','#9a386e','#525d67'];
 const dark=['#8bbcff','#ff939c','#73e0b5','#bfc3ca','#cba5ff','#ffb17a','#69dce8','#efd075','#f6a0d0','#b3c3d1'];
 function grammarCategory(raw,mode){
  const [pos='',a='',b='']=String(raw||'').split('-');
  const nominal=['N','A','T','P','R','D','I','X','F','S','C'];
  if(!pos)return null;
  if(mode==='pos'){
   if(Object.hasOwn(palettes.pos,pos))return pos;
   if(nominal.includes(pos))return 'pron';
   if(['PRT','COND','INJ'].includes(pos))return 'particle';
   return 'other';
  }
  if(pos==='V'&&/^[PIFARL][AMPEDON][ISOMNP]$/.test(a)){
   if(mode==='tense')return a[0];
   if(mode==='voice')return a[1];
   if(mode==='mood')return a[2];
   if(mode==='number'&&/^[123][SP]$/.test(b))return b[1];
  }
  let tail=pos==='V'&&a[2]==='P'?b:nominal.includes(pos)?a.replace(/^[123]/,''):'';
  if(!/^[NGDAV][SP][MFN]?$/.test(tail))return null;
  return mode==='case'?tail[0]:mode==='number'?tail[1]:mode==='gender'?tail[2]||null:null;
 }
 const combinedOptions=document.getElementById('grammarCombinedOptions');
 const combinedChecks=[...combinedOptions.querySelectorAll('[data-grammar-mark]')];
 const combinedFlags={tense:true,mood:true,voice:true};
 try{const saved=JSON.parse(localStorage.getItem('dgt-grammar-marks')||'{}');for(const k of Object.keys(combinedFlags))if(typeof saved[k]==='boolean')combinedFlags[k]=saved[k]}catch{}
 for(const cb of combinedChecks){cb.checked=combinedFlags[cb.dataset.grammarMark];cb.onchange=()=>{combinedFlags[cb.dataset.grammarMark]=cb.checked;localStorage.setItem('dgt-grammar-marks',JSON.stringify(combinedFlags));void refreshGrammar()}}
 const combinedTense={P:['#126b61','#80e3cf'],I:['#72509d','#c5a5ff'],F:['#155ba8','#91c5ff'],A:['#9b381e','#ffad89'],R:['#8d256b','#ff9ed5'],L:['#735900','#eed079']};
 const combinedMood={S:['#e4e3ff','#39345c'],M:['#f4dfb0','#493c20'],O:['#e0ecfa','#243b55'],N:['#dceee6','#25443b'],P:['#f0dce6','#4c2e43']};
 function markCombined(el,cat,channel){
  el.classList.add('grammar-combined');
  if(channel==='tense'&&combinedTense[cat]){
   el.classList.add('grammar-verb-tense');el.style.setProperty('--verb-light',combinedTense[cat][0]);el.style.setProperty('--verb-dark',combinedTense[cat][1]);
  }
  if(channel==='mood'&&combinedMood[cat]){
   el.classList.add('grammar-verb-mood');el.style.setProperty('--mood-light',combinedMood[cat][0]);el.style.setProperty('--mood-dark',combinedMood[cat][1]);
  }
  if(channel==='voice'&&['P','O'].includes(cat))el.classList.add('grammar-verb-passive');
 }
 let overlayGeneration=0, refLookup=null;
 function grammarColor(el,key,mode){
  const i=Object.keys(palettes[mode]).indexOf(key);
  if(i<0)return;
  el.classList.add('grammar-coloured');
  el.style.setProperty('--grammar-light',light[i]);
  el.style.setProperty('--grammar-dark',dark[i]);
 }
 function clearGrammar(){
  document.querySelectorAll('.grammar-combined').forEach(el=>{el.classList.remove('grammar-combined','grammar-verb-tense','grammar-verb-mood','grammar-verb-passive');for(const p of ['--verb-light','--verb-dark','--mood-light','--mood-dark'])el.style.removeProperty(p)});
  document.querySelectorAll('.grammar-coloured').forEach(el=>{el.classList.remove('grammar-coloured');el.style.removeProperty('--grammar-light');el.style.removeProperty('--grammar-dark');el.removeAttribute('data-grammar-label')});
 }
 async function refreshGrammar(){
  const gen=++overlayGeneration, mode=overlay.value;
  hideHelp();clearGrammar();combinedOptions.hidden=mode!=='combined'||!['study','chapter','range'].includes(state.mode);legend.replaceChildren();legend.hidden=mode==='off'||!['study','chapter','range'].includes(state.mode);
  if(legend.hidden||!state.data)return;
  legend.textContent='Loading grammar…';
  const slug=state.slug,ch=state.chapter,data=state.data,view=state.mode,vn=state.verse;
  try{
   const d=await load();
   if(gen!==overlayGeneration||slug!==state.slug||ch!==state.chapter||view!==state.mode||view==='study'&&vn!==state.verse||data!==state.data)return;
   if(!refLookup)refLookup=new Map(d.refs.map((r,i)=>[r.slice(0,3).join('/'),i]));
   const used=new Set(), combinedUsed={tense:new Set(),mood:new Set(),voice:new Set()};
   for(const entry of (view==='range'?rangeRows:data.verses.map(v=>({v,ref:{slug,chapter:ch,key:slug+'/'+ch+'/'+v.v}})))){
    const verse=entry.v;
    if(view==='study'&&verse.v!==vn)continue;
    const root=view==='range'?document.getElementById('range-'+entry.ref.key):view==='study'?document.getElementById('verseCard'):document.getElementById('v'+verse.v);
    if(!root)continue;
    const m=d.morphology[refLookup.get(entry.ref.key)]||{};
    const byId=new Map();
    for(const [i,item] of (verse.alignment?.greek||[]).entries()){
     const raw=m[i]?.[1], cat=mode==='combined'?raw||null:grammarCategory(raw,mode);
     for(const id of item.ids||[]){
      if(!byId.has(id))byId.set(id,new Set());
      byId.get(id).add(cat||null);
     }
    }
    for(const el of root.querySelectorAll('#greek .align-token,#translit .align-token,.cv-greek .align-token,.cv-translit .align-token')){
     const ids=(el.dataset.ids||'').split(',').filter(Boolean), cats=new Set();
     for(const id of ids)for(const cat of byId.get(id)||[null])cats.add(cat);
     if(cats.size!==1)continue;
     const cat=[...cats][0];
     if(mode==='combined'){
      if(!cat)continue;
      for(const channel of ['tense','mood','voice']){
       if(!combinedFlags[channel])continue;
       const key=grammarCategory(cat,channel);
       if(!key||!Object.hasOwn(palettes[channel],key))continue;
       markCombined(el,key,channel);combinedUsed[channel].add(key);
      }
      continue;
     }
     if(!cat||!Object.hasOwn(palettes[mode],cat))continue;
     grammarColor(el,cat,mode);el.dataset.grammarLabel=palettes[mode][cat];used.add(cat);
    }
   }
   legend.replaceChildren();
   if(mode==='combined'){
    for(const channel of ['tense','mood','voice']){
     if(!combinedFlags[channel])continue;
     const group=document.createElement('div');group.className='grammar-legend-group';
     const title=document.createElement('strong');title.append(helpWord(({tense:'Tense',mood:'Mood',voice:'Voice'})[channel]),document.createTextNode(({tense:' form (text)',mood:' / nonfinite form (background)',voice:' (underline)'})[channel]+': '));group.append(title);
     for(const [key,label] of Object.entries(palettes[channel])){
      if(!combinedUsed[channel].has(key))continue;
      const span=helpWord(label);
      markCombined(span,key,channel);
      if(channel==='voice'&&['E','N'].includes(key))span.textContent+=' (ambiguous; not underlined)';
      group.append(span);
     }
     if(combinedUsed[channel].size)legend.append(group);
    }
    if(!legend.children.length)legend.textContent='No enabled verb markings in this passage.';
    return;
   }
   const group=document.createElement('div');group.className='grammar-legend-group';
   const title=document.createElement('strong');
   title.append(helpWord(({pos:'Word type',case:'Case',tense:'Tense',voice:'Voice',mood:'Mood',number:'Number',gender:'Gender'})[mode]),document.createTextNode(': '));
   group.append(title);
   for(const [key,label] of Object.entries(palettes[mode])){
    if(!used.has(key))continue;
    const span=helpWord(label);grammarColor(span,key,mode);group.append(span);
   }
   if(!used.size){const note=document.createElement('span');note.textContent='No verified matching grammar categories in this passage. Enable Greek or transliteration to see colours.';group.append(note)}
   legend.append(group);
  }catch(e){if(gen===overlayGeneration)legend.textContent='Grammar overlay unavailable: '+e.message}
 }
 const savedGrammar=localStorage.getItem('dgt-grammar-overlay')||'off';
 overlay.value=(savedGrammar==='combined'||Object.hasOwn(palettes,savedGrammar))?savedGrammar:'off';
 overlay.addEventListener('change',()=>{localStorage.setItem('dgt-grammar-overlay',overlay.value);void refreshGrammar()});
 // Reader render hooks schedule after the synchronous render, not on hover.
 window.refreshDgtGrammar=()=>{clearStaleQuick();if(overlay.value==='off'){++overlayGeneration;clearGrammar();combinedOptions.hidden=true;legend.hidden=true;return}void refreshGrammar()};
 window.refreshDgtGrammar();

})();
