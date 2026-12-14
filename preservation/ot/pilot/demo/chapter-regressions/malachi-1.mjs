import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="mal-1-";
export function check({verses,correspondence}) {
    const byId=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>byId.get("mt/wlc/Mal/1/"+n),gr=n=>byId.get("lxx/swete/Mal/1/"+n);
    for(let n=1;n<=14;++n){
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);assert.deepEqual(row.lxx,[gr(n).id]);
    }
    const d=v=>v.layers.direct.text;
    assert.match(d(mt(1)),/hand of Malachi/);assert.match(d(gr(1)),/hand of a messenger.*your hearts/);
    assert.match(d(mt(7)),/have we polluted you/);assert.match(d(gr(7)),/have we defiled them/);
    assert.match(d(mt(10)),/Who even among you then will shut the doors/);
    assert.match(d(gr(10)),/doors will be shut/);
    assert.match(d(mt(11)),/my name is great.*incense is burned and presented.*my name is great/);
    assert.match(d(gr(11)),/my name has been glorified.*incense is brought near.*my name is great/);
    const v=gr(12);
    assert.ok(v.source_text.includes("λέλ γειν"));
    const parts=v.source_tokens.flatMap(q=>q.components).filter(q=>["λέλ","γειν"].includes(q.surface));
    const token=v.layers.direct.tokens.find(t=>t.surface==="saying");
    const hit=highlight(v,token.id);
    assert.equal(parts.length,2);assert.ok(parts.every(q=>hit.has(q.id)));
    assert.match(d(mt(13)),/you snorted at it/);assert.match(d(gr(13)),/I blew them away/);
    assert.match(d(mt(14)),/my name is feared/);assert.match(d(gr(14)),/my name is manifest/);
}
