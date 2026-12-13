/* Run from the app directory with node scripts/test-reading-plans.cjs. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const fetch = async path => ({ok:true,json:async () => JSON.parse(fs.readFileSync(path,'utf8'))});
const context = vm.createContext({fetch,assert,console});
const source = ['references.js','chronology.js','reading-plans.js'].map(path=>fs.readFileSync(path,'utf8')).join('\n');
const checks = `
(async () => {
 const {books} = await (await fetch('data/books.json')).json();
 const data = await loadReadingCorpus(books);
 for (const order of ['canonical','chronological']) {
  assert.equal(data[order].length,7939);
  assert.equal(new Set(data[order]).size,7939);
  for (const days of [1,30,60,90,180,365,421,7939]) {
   const plan = makeReadingPlan(data,order,days,'2024-02-28',false,'02');
   assert.equal(plan.assignments.length,days);
   assert.equal(plan.assignments.flatMap(day=>day.keys).join(','),data[order].map(verse=>verse.key).join(','));
   assert.equal(validateReadingPlan(plan,data,['02']),plan);
   if (days === 90) {
    const weights = plan.assignments.map(day=>day.keys.reduce((sum,key)=>sum+data.byKey.get(key).words,0));
    const average = weights.reduce((a,b)=>a+b,0)/days;
    assert(weights.every(weight=>Math.abs(weight-average)/average < .20));
    assert.equal(plan.assignments[1].date,'2024-02-29');
    plan.completed = plan.assignments[0].keys.slice(0,3);
    const updated = rescheduleReading(plan,data,'2024-03-04','2024-04-20');
    assert.deepEqual(updated.completed,plan.completed);
    assert(updated.assignments[0].keys.every(key=>plan.completed.includes(key)));
    assert.equal(validateReadingPlan(updated,data,['02']),updated);
    updated.assignments[0].keys.push(updated.assignments[0].keys[0]);
    assert.throws(()=>validateReadingPlan(updated,data,['02']),/duplicate/);
   }
  }
 }
 assert.equal(readingDate('2026-12-31',1),'2027-01-01');
 assert.throws(()=>readingDate('2026-02-29'));
 console.log('Validated canonical and chronological presets, custom durations, workload, dates, rescheduling and backup validation.');
})()
`;
vm.runInContext(source+checks,context).catch(error=>{console.error(error);process.exitCode=1;});
