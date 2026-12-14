import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="zech-11-";
export function check({verses,correspondence}) {
    const byId=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>byId.get("mt/wlc/Zech/11/"+n),gr=n=>byId.get("lxx/swete/Zech/11/"+(n===17?18:n));
    for(let n=1;n<=17;++n){
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);assert.deepEqual(row.lxx,[gr(n).id]);
    }
    assert.ok(!byId.has("lxx/swete/Zech/11/17"));
    const d=v=>v.layers.direct.text;
    assert.match(d(mt(3)),/shepherds.*young lions/);
    assert.match(d(gr(2)),/lamenting shepherds/);
    assert.doesNotMatch(d(gr(3)),/shepherds/);
    assert.match(d(gr(7)),/slaughter into the Canaan region/);
    const v=gr(7);
    const joined=v.source_tokens.find(q=>q.surface==="σφαγῆςεἰς");
    assert.ok(joined);
    assert.deepEqual(joined.components.map(q=>q.surface),["σφαγῆς","εἰς"]);
    assert.equal(joined.components[0].end,joined.components[1].start);
    for(const [word,i] of [["slaughter",0],["into",1]]){
        const hit=highlight(v,v.layers.direct.tokens.find(t=>t.surface===word).id);
        assert.deepEqual(joined.components.filter(q=>hit.has(q.id)).map(q=>q.id),[joined.components[i].id]);
    }
    assert.match(d(mt(12)),/thirty pieces of silver/);
    assert.match(d(gr(12)),/thirty silver pieces/);
    for(const [r,word] of [[mt(13),"potter"],[gr(13),"vessel"]]){
        const found=r.layers.direct.tokens.filter(t=>t.surface===word);
        assert.equal(found.length,2);
        const sets=found.map(t=>[...highlight(r,t.id)].filter(id=>r.source_tokens.some(q=>q.components.some(c=>c.id===id))));
        assert.equal(sets[0].filter(k=>sets[1].includes(k)).length,0);
    }
}
