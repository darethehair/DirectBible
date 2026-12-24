import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {rename,rm} from 'node:fs/promises';
import {resolve} from 'node:path';
export const fixtureRoot=resolve('integrated/DirectBible-Audio');
let fixtureOwned=false;
export function createRecordedFixtures(){
 assert.ok(!existsSync(fixtureRoot),'Refusing to overwrite an existing audio fixture directory');fixtureOwned=true;
 execFileSync('python3',[fileURLToPath(new URL('prepare-recorded-fixtures.py',import.meta.url)),fixtureRoot],{stdio:'inherit',timeout:90000});
}
export async function removeRecordedFixtures(){if(fixtureOwned){await rm(fixtureRoot,{recursive:true,force:true});fixtureOwned=false}}
async function bookControls(p,witness,book){
 // Switching Testaments replaces the native reader iframe asynchronously.
 // Do not inspect Settings in the old reader (both have #db-settings).
 const f=p.frameLocator('#reader'),isNT=witness==='nt';
 await f.locator(isNT?'#db-nt-quick-launch':'#db-ot-voice-launch').waitFor({state:'attached',timeout:60000});
 const s=f.locator('#db-settings');await s.waitFor({timeout:60000});
 if(!await s.evaluate(n=>n.open))await s.locator(':scope > summary').click();
 const o=s.locator('#db-offline-availability');await o.waitFor({timeout:30000});
 if(!await o.evaluate(n=>n.open))await o.locator('summary').first().click();
 const audio=o.locator('#db-offline-recorded-books');await audio.waitFor({timeout:30000});if(!await audio.evaluate(n=>n.open))await audio.locator('summary').click();
 await audio.getByLabel('Recorded audio testament').selectOption(witness);await audio.getByLabel('Recorded audio book').selectOption(book);
 return audio;
}
export async function verifyDownloadBooks(p,root){
 let a=await bookControls(p,'nt','jude');await a.getByRole('button',{name:'Save book offline'}).click();
 await a.getByRole('status').getByText(/Ready · 25\/25 verified verses/).waitFor({timeout:60000});
 await p.goto(root+'#ot/obadiah/1/1?reading=mt');a=await bookControls(p,'mt','Obad');
 const missing=resolve(fixtureRoot,'recorded-english-v1/mt/Obad/Obad/001/003.opus');
 await rename(missing,missing+'.test-unavailable');
 try{
  await a.getByRole('button',{name:'Save book offline'}).click();
  await a.getByRole('status').getByText(/Could not complete/).waitFor({timeout:60000});
  await a.getByRole('button',{name:'Check saved audio'}).click();
  await a.getByRole('status').getByText(/Partial · [1-9][0-9]*\/21 verified verses/).waitFor({timeout:60000});
 }finally{await rename(missing+'.test-unavailable',missing)}
 await a.getByRole('button',{name:'Save book offline'}).click();
 await a.getByRole('status').getByText(/Ready · 21\/21 verified verses/).waitFor({timeout:60000});
 console.log('Verified direct saved recorded audio and actual partial download retry, both Testaments.');
}
export async function verifyDownloadedPlayback(q,root){
 let a=await bookControls(q,'nt','jude');await a.getByRole('button',{name:'Check saved audio'}).click();await a.getByRole('status').getByText(/Ready · 25\/25 verified verses/).waitFor({timeout:30000});
 const f=q.frameLocator('#reader');await f.locator('#db-nt-quick-launch').click();await f.locator('#db-narrator-choice').selectOption('personal-db-stream-nt');await f.locator('#db-audio-quick').click();
 await f.locator('#compact-v1.audio-current').waitFor({timeout:30000});
 assert.ok(await f.locator('#recordedAudio').evaluate(n=>n.duration>1&&!n.paused));await f.locator('#audioStop').click();
 await q.goto(root+'#ot/obadiah/1/1?reading=mt');a=await bookControls(q,'mt','Obad');await a.getByRole('button',{name:'Check saved audio'}).click();await a.getByRole('status').getByText(/Ready · 21\/21 verified verses/).waitFor({timeout:30000});
 await f.locator('#db-ot-voice-launch').click();const ot=f.locator('#db-ot-listen');await ot.getByLabel('Narrator').selectOption('db-stream:personal-db-darethehair-mt');await f.locator('#db-ot-quick-play').click();
 await ot.getByText(/Playing Obad 1:1/).waitFor({timeout:30000});assert.ok(await ot.locator('audio').evaluate(n=>n.duration>1&&!n.paused));await ot.getByRole('button',{name:'Stop',exact:true}).click();
 console.log('Actual cached recorded audio playback for Jude and Obadiah in a disconnected browser.');
}
