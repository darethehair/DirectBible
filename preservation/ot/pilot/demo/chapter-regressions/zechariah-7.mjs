import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="zech-7-";
export function check({verses,correspondence}) {
    const byId=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>byId.get("mt/wlc/Zech/7/"+n),gr=n=>byId.get("lxx/swete/Zech/7/"+n);
    for(let n=1;n<=14;++n){
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]); assert.deepEqual(row.lxx,[gr(n).id]);
    }
    const d=v=>v.layers.direct.text;
    assert.match(d(mt(2)),/Bethel sent Sharezer/);
    assert.match(d(gr(2)),/Arbeseer the king.*to Bethel/);
    assert.match(d(mt(3)),/Should I weep.*abstaining/);
    assert.match(d(gr(3)),/Has the sanctuary come in here/);
    assert.match(d(mt(7)),/Negev.*Shephelah/);
    assert.match(d(gr(7)),/hill country.*plain/);
    assert.match(d(mt(10)),/plan.*evil/);
    assert.match(d(gr(10)),/hold a grudge/);
    assert.match(d(mt(12)),/heart like adamant/);
    assert.match(d(gr(12)),/heart disobedient.*my law/);
    assert.match(d(mt(14)),/scattered them like a storm.*land of delight/);
    assert.match(d(gr(14)),/cast them out.*chosen land/);
    assert.match(gr(9).source_text,/ΙΙαντοκράτωρ/u);
    const v=mt(5);
    const strip=s=>s.normalize("NFD").replace(/\p{M}/gu,"");
    const source=v.source_tokens.flatMap(q=>q.components).filter(q=>strip(q.surface)==="צמתם"||strip(q.surface)==="צמת");
    const dest=v.layers.direct.tokens.filter(t=>t.surface==="fasted"||t.surface==="fast");
    assert.equal(source.length,2);assert.equal(dest.length,2);
    for(let i=0;i<2;++i){
        const hit=highlight(v,dest[i].id);
        assert.deepEqual(source.filter(q=>hit.has(q.id)).map(q=>q.id),[source[i].id]);
    }
}
