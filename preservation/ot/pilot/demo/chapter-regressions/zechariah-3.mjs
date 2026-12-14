import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="zech-3-";
export function check({verses,correspondence}) {
    const map=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>map.get("mt/wlc/Zech/3/"+n),gr=n=>map.get("lxx/swete/Zech/3/"+n);
    for(let n=1;n<=10;++n){
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]); assert.deepEqual(row.lxx,[gr(n).id]);
    }
    const direct=v=>v.layers.direct.text;
    assert.match(direct(mt(1)),/Joshua.*accuser.*to accuse/);
    assert.match(direct(gr(1)),/Joshua.*slanderer.*to oppose/);
    assert.match(gr(3).source_text,/ἣν/u);
    assert.match(direct(mt(4)),/guilt.*festal garments/);
    assert.match(direct(gr(4)),/lawless deeds.*floor-length robe/);
    assert.match(direct(mt(5)),/I said.*clean turban.*clean turban/);
    assert.doesNotMatch(direct(gr(5)),/I said/);
    assert.match(direct(mt(7)),/courts.*access/);
    assert.match(direct(gr(7)),/court.*people moving about/);
    assert.match(direct(mt(8)),/my servant, Branch/);
    assert.match(direct(gr(8)),/my servant, Rising/);
    assert.match(direct(mt(9)),/engraving.*remove the guilt/);
    assert.match(direct(gr(9)),/digging a pit.*feel all the wrongdoing/);
    const bare=s=>s.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"");
    for(const [v,word] of [[mt(2),"יגער"],[gr(2),"επιτιμησαι"]]){
        const source=v.source_tokens.flatMap(q=>q.components).filter(q=>bare(q.surface)===word);
        const dest=v.layers.direct.tokens.filter(q=>bare(q.surface)==="rebuke");
        assert.equal(source.length,2);assert.equal(dest.length,2);
        for(let i=0;i<2;++i){
            const linked=highlight(v,dest[i].id);
            assert.deepEqual(source.filter(q=>linked.has(q.id)).map(q=>q.id),[source[i].id]);
        }
    }
}
