import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {adaptIndex,validRef,within,initialPlace} from './nt-atlas-data.mjs';
import {extent,local,contextExtent} from './geometry.mjs';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url)));
const pilot=read('./galilee.json'),index=read('./generated/nt-index.json'),context=read('./generated/context.json');
const atlas=adaptIndex(index,pilot,'acts.28.16');
assert(atlas.full);assert(atlas.places.length>=178);
assert.equal(index.stats.unmatchedReferences,0);
assert.equal(index.stats.verses,Object.keys(index.verseLinks).length);
assert(validRef('1corinthians.1.2'));assert(!validRef('genesis.1.1'));assert(!validRef('john.0.1'));
assert(atlas.focus.has(atlas.places.find(p=>/Rome/.test(p.name)).id));
const b=extent(pilot.bounds),outer=contextExtent(context.bounds,b);
for(const p of atlas.places)for(const c of p.candidates)assert(within(local(c.coordinates,b),outer),p.name+' outside atlas');
for(const links of Object.values(index.verseLinks))for(const link of links)assert(atlas.places.some(p=>p.id===link.id));
assert.equal(adaptIndex(null,pilot,'john.1.44').places.length,4);
assert(adaptIndex(index,pilot,'john.1.44').focus.has('a91b732'));
assert(adaptIndex(index,pilot,'john.3.16').focus.size===0);
assert(!index.verseLinks['acts.19.40']?.some(l=>index.places[l.id].name==='Rome'));
const seven=index.verseLinks['revelation.1.11'];assert.equal(seven.length,7);assert(seven.every(l=>l.reviewStatus==='greek-reviewed'&&l.greekTokenIndices.length===1));
assert.equal(index.verseLinks['acts.28.16'].find(l=>index.places[l.id].name==='Rome').reviewStatus,'greek-reviewed');
console.log('Full NT geography integration fixtures passed:',index.stats);

const rome=atlas.places.find(p=>/^Rome$/.test(p.name));
assert(rome&&atlas.focus.has(rome.id));
assert.equal(atlas.places[initialPlace(atlas.places,atlas.focus,rome.id,'acts.28.16')].name,'Rome');
assert.equal(initialPlace(pilot.places,null,rome.id,'acts.28.16'),-1);
assert.equal(initialPlace(atlas.places,atlas.focus,'a91b732','acts.28.16'),-1);
const rc=rome.candidates[0].coordinates;
assert(Math.abs(rc[0]-12.5)<1&&Math.abs(rc[1]-41.9)<1,'Rome candidate should be in Rome');

import {JOURNEYS,resolveJourney} from './journeys.mjs';
assert.equal(JOURNEYS.length,5);
const unresolved=[];
for(const j of JOURNEYS){
 const stops=resolveJourney(j,index);
 assert(stops.length>=10,j.id);
 for(const stop of stops){
  assert(validRef(stop.ref));
  assert(['land','sea','unspecified'].includes(stop.travel));
  if(!stop.placeId||!stop.coordinates)unresolved.push(j.id+' '+stop.ref+' '+stop.place);
  if(stop.placeId)assert(index.verseLinks[stop.ref].some(l=>l.id===stop.placeId));
 }
 console.log('JOURNEY',j.id,stops.length,'waypoints;',stops.filter(s=>s.coordinates).length,'mapped');
}
console.log('JOURNEY UNRESOLVED',JSON.stringify(unresolved));
// No substitute place is allowed. An uncertain/missing identification is
// displayed as a gap, never silently connected to unrelated coordinates.
const bad=resolveJourney({stops:[{ref:'acts.28.16',place:'Bethsaida 1'}]},index)[0];
assert.equal(bad.placeId,null);assert.equal(bad.coordinates,null);
const paul=resolveJourney(JOURNEYS[0],index);
assert(paul[0].placeId&&paul[0].coordinates);
assert.equal(paul[0].placeId,paul.at(-1).placeId);
const romeJourney=resolveJourney(JOURNEYS.find(j=>j.id==='paul-rome'),index);
assert.equal(romeJourney.at(-1).placeId,rome.id);
