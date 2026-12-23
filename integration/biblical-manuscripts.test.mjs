import assert from 'node:assert/strict';
export async function verifyBiblicalManuscripts(b,root){for(const [width,theme] of [[1280,'light'],[390,'dark'],[320,'light']]){
 const c=await b.newContext({viewport:{width,height:850},colorScheme:theme,serviceWorkers:'block'}),p=await c.newPage();let errors=[],external=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(root)&&r.resourceType()==='image')external.push(r.url())});
 try{
  await p.goto(root+'#ot/genesis/1?reading=mt');const f=p.frameLocator('#reader'),settings=f.locator('#db-settings');await settings.waitFor({timeout:60000});if(!await settings.evaluate(n=>n.open))await settings.locator(':scope > summary').click();
  await f.getByRole('button',{name:'Charts',exact:true}).click();await f.getByRole('button',{name:'Biblical Manuscripts',exact:true}).click();
  const chart=p.locator('#db-biblical-manuscripts');await chart.waitFor();assert.equal(await chart.locator('.bm-row').count(),19);assert.equal(await chart.locator('.bm-row').first().getAttribute('data-id'),'ketef-hinnom');assert.equal(await chart.locator('.bm-row').last().getAttribute('data-id'),'ibn-merwas');
  const dims=await chart.evaluate(n=>({view:n.clientWidth,scroll:n.scrollWidth,plot:n.querySelector('.bm-scroll').scrollWidth,container:n.querySelector('.bm-scroll').clientWidth}));assert.ok(dims.scroll<=dims.view+1,JSON.stringify(dims));assert.ok(dims.plot>=dims.container);
  await chart.getByLabel('Tradition',{exact:true}).selectOption('nt');assert.equal(await chart.locator('.bm-row').count(),8);
  await chart.getByLabel('Image / text availability',{exact:true}).selectOption('blocked');assert.equal(await chart.locator('.bm-row').count(),0);await chart.getByText('No manuscripts match these filters.').waitFor();
  await chart.getByRole('button',{name:'Reset filters'}).click();await chart.getByLabel('Search manuscripts',{exact:true}).fill('leningrad');assert.equal(await chart.locator('.bm-row').count(),1);
  await chart.locator('[data-id=leningrad] .bm-name').click();assert.match(p.url(),/#charts\/manuscripts\/leningrad$/);await chart.locator('#bm-profile').getByText('Photographs rights-blocked',{exact:true}).waitFor();assert.ok(await chart.getByText(/Westminster Leningrad Codex via Open Scriptures/).isVisible());assert.ok(await chart.getByRole('link',{name:'Genesis 1:1',exact:true}).isVisible());
  await p.reload();await chart.getByRole('heading',{name:'Leningrad Codex',exact:true}).waitFor();
  await c.setOffline(true);await chart.getByRole('button',{name:'Reset filters'}).click();await chart.getByLabel('Search manuscripts',{exact:true}).fill('P75');await chart.locator('[data-id=p75] .bm-name').click();assert.match(await chart.locator('#bm-profile-content').innerText(),/4th c\.|fourth-century|4th c/);assert.equal(external.length,0);
  await c.setOffline(false);await chart.getByRole('link',{name:'John 1:1',exact:true}).click();await p.waitForURL(/#nt\/john\/1\/1/);await f.locator('.align-token').first().waitFor({timeout:60000});
  await p.goto(root+'#charts/manuscripts/great-isaiah');await chart.getByRole('link',{name:'Isaiah 53:11',exact:true}).click();await p.waitForURL(/#ot\/isaiah\/53\/11/);await f.locator('[data-isaiah-id="mt/wlc/Isa/53/11"]').scrollIntoViewIfNeeded({timeout:60000});await f.locator('[data-isaiah-id="mt/wlc/Isa/53/11"] [data-isaiah-layer=direct]').getByText(/light/i).first().waitFor({timeout:60000});
  assert.deepEqual(errors,[]);console.log(width,theme,'PASS: 19 rows, menu, filters, sources, deep links, offline-loaded metadata, no new image requests, witness links');
 }finally{await c.close()}
}}
