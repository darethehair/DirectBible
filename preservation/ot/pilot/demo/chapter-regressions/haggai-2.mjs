import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="hag-2-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Hag/2/"+n),gr=n=>ids.get("lxx/swete/Hag/2/"+n);
    for(let n=1;n<=23;++n){
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]); assert.deepEqual(row.lxx,[gr(n).id]);
    }
    assert.match(gr(1).layers.direct.text,/twenty-fourth of the sixth month/);
    assert.match(gr(1).layers.direct.text,/seventh month/);
    assert.doesNotMatch(mt(1).layers.direct.text,/sixth month/);
    assert.match(mt(5).layers.direct.text,/Egypt/);
    assert.doesNotMatch(gr(5).layers.direct.text,/Egypt/);
    const m=gr(1).source_tokens.findIndex(q=>q.surface.trim()==="(1)");
    assert.ok(m>=0 && gr(1).source_tokens[m].kind==="punctuation" && !gr(1).source_tokens[m].components.length);
    assert.equal(gr(1).source_tokens[m].end,gr(1).source_tokens[m+1].start);
    const v=gr(4);
    assert.ok(v.source_text.startsWith("§4καὶ"));
    assert.equal(v.source_tokens[0].surface,"§4");assert.equal(v.source_tokens[0].kind,"punctuation");
    assert.equal(v.source_tokens[0].end,v.source_tokens[1].start);
    const c=v.source_tokens.flatMap(q=>q.components).filter(q=>["Ζοροβα","βέλ"].includes(q.surface));
    const hit=highlight(v,v.layers.direct.tokens.find(t=>t.surface==="Zerubbabel").id);
    assert.equal(c.length,2);assert.ok(c.every(q=>hit.has(q.id)));
}
