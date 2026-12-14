import assert from "node:assert/strict";
import { highlight } from "../highlight.mjs";
export const mappingPrefix="joel-3-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Joel/3/"+n);
    const gr=n=>ids.get("lxx/swete/Joel/2/"+(27+n));
    for(let n=1;n<=5;++n) {
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);
        assert.deepEqual(row.lxx,[gr(n).id]);
    }
    assert.match(mt(1).layers.direct.text,/pour out my Spirit/);
    assert.match(gr(1).layers.direct.text,/pour out from my Spirit/);
    assert.match(mt(2).layers.direct.text,/on the male servants/);
    assert.match(gr(2).layers.direct.text,/on my male servants/);
    assert.match(mt(3).layers.direct.text,/columns of smoke/);
    assert.match(gr(3).layers.direct.text,/vapor of smoke/);
    assert.match(mt(4).layers.direct.text,/awe-inspiring/);
    assert.match(gr(4).layers.direct.text,/manifest/);
    assert.match(mt(5).layers.direct.text,/among the survivors whom Yahweh calls/);
    assert.match(gr(5).layers.direct.text,/those bringing good news whom the Lord has called/);
    for(const [v,lemma,word] of [[mt(5),"oshb:3068","Yahweh"],[gr(5),"pilot-grc:κύριος","Lord"]]) {
        const src=v.source_tokens.flatMap(t=>t.components).filter(t=>t.lemma_id===lemma);
        const dst=v.layers.direct.tokens.filter(t=>t.surface===word);
        assert.equal(src.length,3);
        assert.equal(dst.length,3);
        for(let i=0;i<3;++i) {
            const h=highlight(v,dst[i].id);
            for(let j=0;j<3;++j) assert.equal(h.has(src[j].id),i===j);
        }
    }
}
