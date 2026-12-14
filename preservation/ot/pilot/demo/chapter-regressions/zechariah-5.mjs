import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="zech-5-";
export function check({verses,correspondence}) {
    const byId=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>byId.get("mt/wlc/Zech/5/"+n),gr=n=>byId.get("lxx/swete/Zech/5/"+n);
    for(let n=1;n<=11;++n){
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]); assert.deepEqual(row.lxx,[gr(n).id]);
    }
    const d=v=>v.layers.direct.text;
    assert.match(d(mt(1)),/scroll flying/);
    assert.match(d(gr(1)),/sickle flying/);
    assert.match(d(mt(2)),/twenty cubits.*ten cubits/);
    assert.match(d(gr(2)),/twenty cubits.*ten cubits/);
    assert.match(d(gr(3)),/every thief will be punished by this to death, and every false swearer will be punished by this/);
    assert.doesNotMatch(d(mt(3)),/to death/);
    assert.match(gr(3).source_text,/πρόσαοπον/u);
    assert.match(d(mt(6)),/their appearance/);
    assert.match(d(gr(6)),/their wrongdoing/);
    assert.match(d(mt(9)),/wings of the stork/);
    assert.match(d(gr(9)),/wings of a hoopoe/);
    assert.match(d(mt(11)),/Shinar.*it will be set down/);
    assert.match(d(gr(11)),/Babylonia.*they will put it/);
    const bare=s=>s.normalize("NFD").replace(/\p{M}/gu,"");
    const v=gr(3);
    const source=v.source_tokens.flatMap(q=>q.components).filter(q=>bare(q.surface)==="εκδικηθησεται");
    const dest=v.layers.direct.tokens.filter(t=>t.surface==="punished");
    assert.equal(source.length,2);assert.equal(dest.length,2);
    for(let i=0;i<2;++i){
        const linked=highlight(v,dest[i].id);
        assert.deepEqual(source.filter(q=>linked.has(q.id)).map(q=>q.id),[source[i].id]);
    }
}
