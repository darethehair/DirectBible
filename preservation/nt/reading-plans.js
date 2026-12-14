let readingCorpusRequest;

function loadReadingCorpus(books) {
 if (!readingCorpusRequest) {
  readingCorpusRequest = Promise.all([
   loadScriptureIndex(), loadChronology(books), fetch('chronology/nt-word-counts.json')
  ]).then(async ([index, chronology, response]) => {
   if (!response.ok) throw new Error('Reading workload data could not be loaded.');
   const counts = await response.json();
   const canonical = expandScriptureSelection(books.map(({slug}) => ({slug})),index,books);
   const byKey = new Map();
   for (const verse of canonical) {
    const span = index[verse.slug][verse.chapter-1];
    const offset = Array.isArray(span) ? span.indexOf(verse.verse) : verse.verse-1;
    verse.words = counts[verse.slug]?.[verse.chapter-1]?.[offset];
    if (!Number.isInteger(verse.words) || verse.words < 1) throw new Error(`Missing word count for ${verse.label}.`);
    byKey.set(verse.key, verse);
   }
   const chronological = chronology.events.flatMap(event => event.verses.map(verse => byKey.get(verse.key)));
   const edges = new Set(chronology.events.map(event => event.verses[0].key));
   if (chronological.length !== canonical.length || new Set(chronological).size !== canonical.length)
    throw new Error('Reading chronology does not match the New Testament inventory.');
   return {canonical, chronological, byKey, edges};
  }).catch(error => { readingCorpusRequest = null; throw error; });
 }
 return readingCorpusRequest;
}

// Balance actual word counts. Prefer an event or chapter boundary within
// a small allowance around the current ideal without creating empty days.
function distributeReading(verses, days, edges = new Set()) {
 if (!Number.isInteger(days) || days < 1 || days > verses.length)
  throw new Error(`Choose a whole number of days from 1 to ${verses.length}.`);
 const totals = [0];
 for (const verse of verses) totals.push(totals.at(-1) + verse.words);
 let start = 0;
 return Array.from({length:days}, (_, day) => {
  const remaining = days-day;
  if (remaining === 1) return verses.slice(start);
  const target = (totals.at(-1)-totals[start])/remaining;
  const limit = verses.length-remaining+1;
  let best = start+1, cost = Infinity;
  for (let end = start+1; end <= limit; end++) {
   const error = totals[end]-totals[start]-target;
   if (error > cost) break;
   const next = verses[end], previous = verses[end-1];
   const boundary = edges.has(next.key) || previous.slug !== next.slug || previous.chapter !== next.chapter;
   const score = Math.abs(error) + (boundary ? 0 : target*.07);
   if (score < cost) { best = end; cost = score; }
  }
  const assignment = verses.slice(start,best);
  start = best;
  return assignment;
 });
}

function readingToday(now = new Date()) {
 const local = new Date(now.getTime()-now.getTimezoneOffset()*60000);
 return local.toISOString().slice(0,10);
}

function readingDate(start, offset = 0) {
 const date = new Date(start+'T00:00:00Z');
 if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0,10) !== start)
  throw new Error('Choose a valid calendar date.');
 date.setUTCDate(date.getUTCDate()+offset);
 return date.toISOString().slice(0,10);
}

function makeReadingPlan(corpus, order, days, start, listening, narrator) {
 const dates = distributeReading(corpus[order],days,order === 'chronological' ? corpus.edges : new Set());
 return {version:1, order, start, listening, narrator, completed:[],
  assignments:dates.map((verses,i) => ({date:readingDate(start,i),keys:verses.map(verse=>verse.key)}))};
}

function rescheduleReading(plan, corpus, today, end) {
 readingDate(end);
 const start = today > plan.start ? today : plan.start;
 if (end < start) throw new Error('The completion date must be on or after the next reading date.');
 const done = new Set(plan.completed);
 const unread = corpus[plan.order].filter(verse => !done.has(verse.key));
 if (!unread.length) throw new Error('The plan is already complete.');
 const retained = new Map(plan.assignments.map(day => [day.date,day.keys.filter(key=>done.has(key))])
  .filter(([,keys])=>keys.length));
 const available = Math.round((Date.parse(end)-Date.parse(start))/86400000)+1;
 const groups = distributeReading(unread,Math.min(available,unread.length),corpus.edges);
 groups.forEach((group,i) => {
  const offset = groups.length === 1 ? 0 : Math.round(i*(available-1)/(groups.length-1));
  const date = readingDate(start,offset);
  retained.set(date,[...(retained.get(date)||[]),...group.map(verse=>verse.key)]);
 });
 return {...plan,assignments:[...retained].sort(([a],[b])=>a.localeCompare(b)).map(([date,keys])=>({date,keys}))};
}

function validateReadingPlan(plan, corpus, narrators) {
 if (plan?.version !== 1 || !['canonical','chronological'].includes(plan.order)
     || typeof plan.listening !== 'boolean' || !(narrators.includes(plan.narrator) || /^personal-[a-z0-9][a-z0-9-]{0,62}$/.test(plan.narrator))
     || !Array.isArray(plan.assignments) || !Array.isArray(plan.completed))
  throw new Error('This file is not a supported reading plan.');
 readingDate(plan.start);
 const assigned = new Set();
 let previous = '';
 for (const day of plan.assignments) {
  readingDate(day.date);
  if (day.date < plan.start || day.date <= previous || !Array.isArray(day.keys) || !day.keys.length)
   throw new Error('The reading schedule contains an invalid assignment.');
  previous = day.date;
  for (const key of day.keys) {
   if (!corpus.byKey.has(key) || assigned.has(key)) throw new Error('Invalid or duplicate verse in the schedule.');
   assigned.add(key);
  }
 }
 const completed = new Set(plan.completed);
 if (assigned.size !== corpus.byKey.size || completed.size !== plan.completed.length
     || [...completed].some(key=>!assigned.has(key)))
  throw new Error('The schedule or completion records do not match the full New Testament.');
 return plan;
}
