// Production gate: no private draft override. Actual publishing UI and files.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync,copyFileSync} from 'node:fs';
import {join} from 'node:path';
import {openSettings} from './reader-settings.test-utils.mjs';
const pin='f051578775b77b36164cfa16c402563d7d211a55';
const label='Dead Sea Scrolls — one selected witness';
const expectedGen=['dss/etcbc/4Q7/1940279'];
const expectedPs=[2082565,2082575,2082588,2082602,2082609,2085398,2085408,2085420,2085428,2085438,2085459].map(n=>'dss/etcbc/11Q5/'+n);
const expectedPsRefs=['25','26','27','28','29','1','15','16','8','9','29'].map(n=>'Ps 118:'+n+' · 11Q5');
async function choose(p,root,route,ref,witness){
 await p.goto(root+route);
 const f=p.frameLocator('#reader');await openSettings(f);
 await f.getByRole('button',{name:'PDF / print',exact:true}).click();
 const d=f.locator('#db-publish-dialog');await d.waitFor({state:'visible'});
 await d.getByRole('textbox',{name:'Verse reference'}).fill(ref);
 await d.getByLabel('Hebrew/Aramaic MT',{exact:true}).uncheck();
 await d.getByLabel('Greek LXX',{exact:true}).uncheck();
 assert.ok(!(await d.getByLabel('Great Isaiah Scroll (1QIsaᵃ)',{exact:true}).isVisible()));
 await d.getByLabel(label,{exact:true}).check();
 assert.equal(await d.getByLabel('DSS passage numbering',{exact:true}).inputValue(),'mt');
 await d.getByLabel('DSS witness',{exact:true}).locator('option[value="'+witness+'"]').waitFor({state:'attached'});
 await d.getByLabel('DSS witness',{exact:true}).selectOption(witness);
 assert.equal(await d.getByLabel('DSS text selection',{exact:true}).inputValue(),'passage');
 assert.equal(await d.getByLabel('OT edition layout',{exact:true}).isVisible(),false);
 for(const name of ['Original language','Transliteration','Literal English','Direct English']) assert.ok(await d.getByLabel(name,{exact:true}).isChecked());
 return d;
}
async function preview(p,d,ids,rows){
 const pending=p.waitForEvent('popup');await d.getByRole('button',{name:'Preview / print',exact:true}).click();const q=await pending;
 await q.waitForFunction(()=>document.body.textContent.includes('Report not generated:')||[...document.querySelectorAll('button')].some(x=>x.textContent==='Print / Save PDF'&&!x.disabled),null,{timeout:120000});
 try{
  const body=await q.locator('body').innerText();
  assert.ok(!body.includes('Report not generated:'),body.slice(0,600));
  assert.ok(!body.includes('PRIVATE TEST DRAFT'));
  assert.equal(await q.locator('img,svg').count(),0);
  assert.match(await q.locator('.source-attribution').innerText(),/CC BY-NC 4\.0/);
  assert.match(await q.locator('.source-attribution').innerText(),new RegExp(pin));
  const groups=q.locator('.dss-publication-group');
  assert.deepEqual(await groups.evaluateAll(es=>es.map(e=>e.id)),ids.map(id=>'note-source-'+id));
  for(let i=0;i<ids.length;i++){
   const group=groups.nth(i);
   assert.deepEqual(await group.locator('.layers p > span').allTextContents(),rows[i].values);
   assert.equal(await group.locator('.original-scroll span').getAttribute('dir'),'rtl');
   assert.match(await group.innerText(),new RegExp(ids[i]));
  }
  const bytes=await q.pdf({preferCSSPageSize:true,printBackground:true,timeout:120000});
  assert.equal(bytes.subarray(0,5).toString(),'%PDF-');assert.ok(bytes.length>10000);
  return await groups.locator('h3').allTextContents();
 }finally{await q.close()}
}
async function epub(p,d,ids,expectedRows,filename){
 const pending=p.waitForEvent('download',{timeout:120000});await d.getByRole('button',{name:'Download EPUB',exact:true}).click();const download=await pending;const path=await download.path();assert.ok(path);
 // CRC, manifest, actual package rights, IDs, marked layer values and RTL.
 execFileSync('python3',['-c',`import sys,zipfile,xml.etree.ElementTree as E,json,re
exp=json.loads(sys.argv[2])
with zipfile.ZipFile(sys.argv[1]) as z:
 assert z.testzip() is None
 assert z.namelist()[0]=='mimetype' and z.read('mimetype')==b'application/epub+zip'
 assert not any(n.lower().endswith(('.jpg','.jpeg','.png','.webp','.svg')) for n in z.namelist())
 for n in z.namelist():
  if n.endswith(('.xml','.xhtml','.opf')): E.fromstring(z.read(n))
 opf=E.fromstring(z.read('EPUB/package.opf'))
 ns={'opf':'http://www.idpf.org/2007/opf','dc':'http://purl.org/dc/elements/1.1/','h':'http://www.w3.org/1999/xhtml'}
 rights=opf.find('.//dc:rights',ns);assert rights is not None and 'Dead Sea Scrolls' in rights.text and 'CC BY-NC 4.0' in rights.text
 manifest={i.attrib['id']:i.attrib['href'] for i in opf.findall('opf:manifest/opf:item',ns)}
 assert all('EPUB/'+href in z.namelist() for href in manifest.values())
 spine=[manifest[i.attrib['idref']] for i in opf.findall('opf:spine/opf:itemref',ns)]
 roots=[E.fromstring(z.read('EPUB/'+n)) for n in spine if n.endswith('.xhtml')]
 text=' '.join(' '.join(r.itertext()) for r in roots)
 assert 'Martin G. Abegg Jr.' in text and exp['pin'] in text and 'PRIVATE TEST DRAFT' not in text
 groups=[e for r in roots for e in r.iter() if 'dss-publication-group' in e.attrib.get('class','').split()]
 assert len(groups)==len(exp['ids']), (len(groups),len(exp['ids']))
 found=[]
 for e,row in zip(groups,exp['rows']):
  txt=' '.join(e.itertext())
  ident=re.search(r'Native ID: (dss/etcbc/[^ ]+/[0-9]+)',txt)
  assert ident is not None,txt
  found.append(ident.group(1))
  grid=next(x for x in e.iter() if 'layers' in x.attrib.get('class','').split())
  spans=[s for p in grid.findall('h:p',ns) for s in p.findall('h:span',ns)]
  assert [''.join(s.itertext()) for s in spans]==row['values'],(found[-1],[''.join(s.itertext()) for s in spans],row['values'])
  assert spans[0].attrib.get('dir')=='rtl'
 assert found==exp['ids'],(found,exp['ids'])
`,path,JSON.stringify({ids,rows:expectedRows,pin})],{encoding:'utf8'});
 if(process.env.DIRECTBIBLE_EPUB_DIR){mkdirSync(process.env.DIRECTBIBLE_EPUB_DIR,{recursive:true});copyFileSync(path,join(process.env.DIRECTBIBLE_EPUB_DIR,filename+'.epub'))}
}
// Full physical witness source check without a huge PDF each gate; actual
// mobile PDF/EPUB below exercises the repeated Psalm reference.
async function corpusReview(p){
 return p.evaluate(async()=>{
   const module=await import(new URL('dss/reader.mjs',location.href).href);
   const corpus=module.createDssReader();
   const index=await corpus.index();
   const complete=await corpus.witness('11Q5');
   const all=await module.loadDssPublication(corpus,{witness:'11Q5',physical:true});
   const gen=await module.loadDssPublication(corpus,{witness:'4Q7',nativeIds:['mt/wlc/Gen/1/1']});
   const ps=await module.loadDssPublication(corpus,{witness:'11Q5',nativeIds:Array.from({length:29},(_,i)=>'mt/wlc/Ps/118/'+(i+1))});
   return {draft:index.draft,source:index.sourceCommit,draftNodes:index.draftNodes,reviewedNodes:index.reviewedNodes,scope:index.scope,allCount:all.length,physicalIds:all.map(x=>x.id),sourceIds:complete.groups.map(x=>x.id),
    extras:all.filter(x=>!x.mt).map(x=>x.id),deleted:all.filter(x=>x.values[0].includes('{{')).length,gen,ps};
 });
}
export async function verifyDssPublication(browser,root){
 for(const width of [1280,390]){
  const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block',acceptDownloads:true});
  const photos=[];await context.route(/\/dss\/.*\.(?:png|jpe?g|webp|svg)(?:\?|$)/i,r=>{photos.push(r.request().url());return r.abort()});
  try{
   const p=await context.newPage();
   const isGen=width===1280;
   const d=await choose(p,root,isGen?'#ot/genesis/1/1?reading=mt':'#ot/psalms/118/1?reading=mt',isGen?'Genesis 1:1':'Psalms 118:1-29',isGen?'4Q7':'11Q5');
   const data=await corpusReview(p);
   assert.equal(data.draft,false,'Production source must not be a draft');
   assert.equal(data.source,pin);assert.deepEqual([data.scope.Gen,data.scope.Ps,data.scope['11Q5-extra']],[7809,16890,1265]);assert.equal(data.draftNodes,Object.values(data.scope).reduce((a,b)=>a+b,0));assert.equal(data.reviewedNodes,data.draftNodes);
   assert.equal(data.allCount,526);assert.equal(data.extras.length,103);assert.ok(data.extras.includes('dss/etcbc/11Q5/1857557'));
   assert.equal(new Set(data.physicalIds).size,526);assert.deepEqual(data.physicalIds,data.sourceIds);
   assert.ok(data.deleted>0,'Ancient deletion notation must be preserved');
   assert.deepEqual(data.gen.map(r=>r.id),expectedGen);assert.deepEqual(data.ps.map(r=>r.id),expectedPs);
   const headers=await preview(p,d,isGen?expectedGen:expectedPs,isGen?data.gen:data.ps);
   assert.deepEqual(headers,isGen?['Gen 1:1 · 4Q7']:expectedPsRefs);
   if(!isGen)await epub(p,d,expectedPs,data.ps,'DSS-11Q5-Psalm118');
   await d.getByRole('button',{name:'Cancel',exact:true}).click();
   if(!isGen&&data.scope.Ezra){
    const extra=await choose(p,root,'#ot/ezra/4/9?reading=mt','Ezra 4:9','4Q117');
    await extra.getByLabel('DSS passage numbering',{exact:true}).selectOption('lxx');
    await extra.getByLabel('DSS witness',{exact:true}).locator('option[value="4Q117"]').waitFor({state:'attached'});
    await extra.getByLabel('DSS witness',{exact:true}).selectOption('4Q117');
    const rows=await p.evaluate(async()=>{const m=await import(new URL('dss/reader.mjs',location.href).href);return m.loadDssPublication(m.createDssReader(),{witness:'4Q117',nativeIds:['lxx/swete/Ezra/4/9']})});
    const ids=['dss/etcbc/4Q117/2062348'];assert.deepEqual(rows.map(r=>r.id),ids);assert.equal(rows[0].language,'arc');
    await preview(p,extra,ids,rows);await epub(p,extra,ids,rows,'DSS-4Q117-Ezra4-9');await extra.getByRole('button',{name:'Cancel',exact:true}).click();
   }
   assert.deepEqual(photos,[]);
   console.log('DSS production PDF '+(isGen?'Genesis 4Q7':'Psalms 11Q5 plus EPUB')+' verified at '+width+'px');
  }finally{await context.close()}
 }
}
