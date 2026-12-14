import assert from "node:assert/strict";
import { highlight } from "../highlight.mjs";
export const mappingPrefix="amos-8-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Amos/8/"+n),gr=n=>ids.get("lxx/swete/Amos/8/"+n);
    const first=correspondence.find(r=>r.mapping_id===mappingPrefix+1);
    assert.deepEqual(first.mt,[mt(1).id,mt(2).id]);
    assert.deepEqual(first.lxx,[gr(1).id,gr(2).id]);
    assert.equal(first.relation,"span");
    assert.equal(correspondence.some(r=>r.mapping_id===mappingPrefix+2),false);
    for(let n=3;n<=14;++n) {
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);
        assert.deepEqual(row.lxx,[gr(n).id]);
    }
    for(const [v,rx] of [
        [mt(1),/basket of summer fruit/],[gr(1),/vessel of a bird catcher.*What do you see/],
        [mt(2),/What do you see.*The end has come/],[gr(2),/The end has arrived/],
        [mt(3),/songs of the palace/],[gr(3),/ceiling panels of the temple/],
        [mt(6),/refuse of grain/],[gr(6),/trade in all produce/],
        [mt(12),/stagger from sea to sea/],[gr(12),/waters of the sea will be shaken/],
        [mt(14),/way of Beersheba/],[gr(14),/Your god lives, Beersheba/]
    ]) assert.match(v.layers.direct.text,rx);
    for(const [v,k,q] of [[mt(4),"303iN","305vj"],[mt(8),"30kbN","306mC"]]) {
        assert.deepEqual(v.readings.map(r=>[r.display,r.ketiv.upstream_id,r.qere.upstream_id]),[["ketiv",k,q]]);
    }
    assert.match(gr(1).source_text,/^\(1\)Οὕτως.* ¹καὶ/);
    for(const marker of ["(1)"," ¹"]) {
        const slot=gr(1).source_tokens.find(t=>t.surface===marker);
        assert.equal(slot.kind,"punctuation");
        assert.deepEqual(slot.components,[]);
    }
    const v=gr(1),src=v.source_tokens.flatMap(t=>t.components).filter(t=>t.surface==="ἰξευτοῦ");
    const dst=v.layers.direct.tokens.filter(t=>t.surface==="catcher");
    assert.equal(src.length,2);
    assert.equal(dst.length,2);
    for(let i=0;i<2;++i) for(let j=0;j<2;++j)
        assert.equal(highlight(v,dst[i].id).has(src[j].id),i===j);
}
