import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="zech-4-";
export function check({verses,correspondence}) {
    const byId=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>byId.get("mt/wlc/Zech/4/"+n),gr=n=>byId.get("lxx/swete/Zech/4/"+n);
    for(let n=1;n<=14;++n){
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);assert.deepEqual(row.lxx,[gr(n).id]);
    }
    const d=v=>v.layers.direct.text;
    assert.match(mt(2).source_text,/ויאמר/u);
    assert.match(d(mt(2)),/And I said.*a bowl.*seven and seven spouts/);
    assert.match(d(gr(2)),/small lamp.*seven channels/);
    assert.match(d(mt(6)),/Not by might nor by strength, but by my spirit/);
    assert.match(d(gr(6)),/Not by great power nor by strength, but only by my spirit/);
    assert.match(d(mt(7)),/he will bring out the topmost stone.*Favor, favor/);
    assert.match(d(gr(7)),/I will bring out the stone of the inheritance/);
    assert.match(d(mt(10)),/day of small things.*eyes of Yahweh/);
    assert.match(d(gr(10)),/small days.*eyes that look/);
    assert.match(d(mt(12)),/golden pipes that pour out the gold/);
    assert.match(d(gr(12)),/golden lamp nozzles that pour onto and bring up the golden channels/);
    assert.match(d(mt(14)),/sons of the fresh oil/);
    assert.match(d(gr(14)),/sons of richness/);
    const bare=s=>s.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"");
    const v=mt(7);
    const source=v.source_tokens.flatMap(s=>s.components).filter(s=>bare(s.surface)==="חן");
    const target=v.layers.direct.tokens.filter(t=>bare(t.surface)==="favor");
    assert.equal(source.length,2);assert.equal(target.length,2);
    for(let i=0;i<2;++i){
        const linked=highlight(v,target[i].id);
        assert.deepEqual(source.filter(s=>linked.has(s.id)).map(s=>s.id),[source[i].id]);
    }
}
