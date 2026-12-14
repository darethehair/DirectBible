import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="zech-1-";
export function check({verses,correspondence}) {
    const versesById=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>versesById.get("mt/wlc/Zech/1/"+n),gr=n=>versesById.get("lxx/swete/Zech/1/"+n);
    for(let n=1;n<=17;++n){
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);
        assert.deepEqual(row.lxx,[gr(n).id]);
    }
    assert.ok(!correspondence.filter(r=>r.mapping_id.startsWith(mappingPrefix)).flatMap(r=>r.lxx).includes("lxx/swete/Zech/1/18"));
    const direct=v=>v.layers.direct.text;
    assert.match(mt(4).source_text,/ומעליליכם/u);
    assert.match(mt(16).source_text,/וקוה/u);
    assert.match(direct(mt(16)),/have returned.*measuring line/);
    assert.match(direct(gr(16)),/will look.*measuring line.*again/);
    assert.match(direct(mt(8)),/myrtles which were in the hollow.*sorrel/);
    assert.match(direct(gr(8)),/shaded mountains.*dappled gray and variegated/);
    assert.match(gr(11).source_text,/Ιεριωδεύσαμεν/u);
    assert.match(direct(mt(12)),/angry these seventy years/);
    assert.match(direct(gr(12)),/disregarded this seventieth year/);
    const v=mt(17);
    const targets=v.layers.direct.tokens.filter(w=>w.surface.toLowerCase()==="again");
    const sources=v.source_tokens.flatMap(q=>q.components).filter(q=>q.surface.normalize("NFD").replace(/\p{M}/gu,"")==="עוד");
    assert.equal(targets.length,4); assert.equal(sources.length,4);
    for(let i=0;i<sources.length;++i){
        const hit=highlight(v,targets[i].id);
        assert.deepEqual(sources.filter(q=>hit.has(q.id)).map(q=>q.id),[sources[i].id]);
    }
}
