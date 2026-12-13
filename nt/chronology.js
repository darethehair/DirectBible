let chronologyRequest;
function loadChronology(books) {
 if (!chronologyRequest) {
  chronologyRequest = Promise.all([loadScriptureIndex(), fetch('chronology/nt-v1.json')])
   .then(async ([index, response]) => {
    if (!response.ok) throw new Error('The chronological sequence could not be loaded.');
    const document = await response.json();
    const eventByVerse = new Map();
    const events = document.events.map((event, eventIndex) => {
     const ranges = event.ranges.map(range => {
      const [slug, first, from, last, to] = range.split(/[:-]/);
      return first ? {slug, start:{chapter:+first, verse:+from}, finish:{chapter:+last, verse:+to}} : {slug};
     });
     const verses = expandScriptureSelection(ranges, index, books);
     for (const verse of verses) eventByVerse.set(verse.key, eventIndex);
     // Retain authored passage boundaries and the exact deduplicated playback order.
     const seen = new Set();
     const groups = ranges.map(range => expandScriptureSelection([range], index, books).filter(verse => {
      if (seen.has(verse.key)) return false;
      seen.add(verse.key);
      return true;
     })).filter(group => group.length);
     return {...event, verses, groups};
    });
    return {events, eventByVerse};
   }).catch(error => { chronologyRequest = null; throw error; });
 }
 return chronologyRequest;
}
