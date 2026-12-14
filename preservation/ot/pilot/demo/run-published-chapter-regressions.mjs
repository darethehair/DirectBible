import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { gunzipSync } from "node:zlib";

const folder = new URL("./chapter-regressions/", import.meta.url);
const files = existsSync(folder) ? readdirSync(folder).filter(x => x.endsWith(".mjs")).sort() : [];
async function modules() {
    return Promise.all(files.map(async name => {
        const mod = await import(new URL(name, folder));
        assert.equal(typeof mod.check,"function");
        assert.match(mod.mappingPrefix,/^[a-z0-9]+-[1-9][0-9]*-$/);
        return [name,mod];
    }));
}

function dispatch(full, tests) {
    if (!tests.length) return;
    const byId = new Map(full.verses.map(v => [v.id,v]));
    for (const [name,mod] of tests) {
        const chapter = full.correspondence.filter(r => r.mapping_id.startsWith(mod.mappingPrefix));
        assert.ok(chapter.length, name + " missing corresponding data");
        const passageIds = new Set(chapter.flatMap(r => [...r.mt,...r.lxx]));
        assert.ok([...passageIds].every(id=>byId.has(id)), name + " missing linked native records");
        mod.check({ verses: [...passageIds].map(id=>byId.get(id)), correspondence: chapter });
    }
    console.log(`Standalone chapter regressions passed: ${tests.length} modules.`);
}
export async function runPublishedChapterRegressions(full) {
    dispatch(full,await modules());
}

// A standalone diagnostic after packaging loads only relevant native records.
// The normal exhaustive gate calls the function above with its already-loaded data.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href && files.length) {
    const scope=process.argv[3];
    if (scope!==undefined) assert.match(scope,/^[a-zA-Z0-9]+$/);
    const tests=(await modules()).filter(([,mod])=>
        scope===undefined || mod.mappingPrefix.startsWith(scope.toLowerCase()+"-"));
    const input=process.argv[2];
    const index=JSON.parse(readFileSync(input,"utf8"));
    const read=part=>JSON.parse(gunzipSync(readFileSync(join(dirname(input),part.file))));
    const correspondence=index.parts.correspondence.flatMap(read)
        .filter(row=>tests.some(([,mod])=>row.mapping_id.startsWith(mod.mappingPrefix)));
    const need=new Set(correspondence.flatMap(r=>[...r.mt,...r.lxx]));
    const verses=[];
    let offset=0;
    for (const part of index.parts.verses) {
        if (index.navigation.slice(offset,offset+part.count).some(r=>need.has(r.id))) {
            verses.push(...read(part).filter(v=>need.has(v.id)));
        }
        offset+=part.count;
    }
    dispatch({verses,correspondence},tests);
}
