import assert from "node:assert/strict";
import { highlight } from "../highlight.mjs";
export const mappingPrefix="joel-2-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Joel/2/"+n);
    const gr=n=>ids.get("lxx/swete/Joel/2/"+n);
    for(let n=1;n<=27;++n) {
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);
        assert.deepEqual(row.lxx,[gr(n).id]);
    }
    assert.ok(!ids.has("lxx/swete/Joel/2/28"));
    assert.match(mt(1).layers.direct.text,/the day of Yahweh is coming/);
    assert.match(gr(1).layers.direct.text,/the day of the Lord is present/);
    assert.match(mt(3).layers.direct.text,/the garden of Eden/);
    assert.match(gr(3).layers.direct.text,/a garden of delight/);
    assert.match(mt(17).layers.direct.text,/Between the porch and the altar/);
    assert.match(gr(17).layers.direct.text,/At the base of the altar/);
    assert.match(mt(23).layers.direct.text,/the early rain for righteousness/);
    assert.match(gr(23).layers.direct.text,/the food for righteousness/);
    assert.match(mt(25).layers.direct.text,/I will repay/);
    assert.match(gr(25).layers.direct.text,/he will repay/);

    for (const n of [2,23]) {
        const v=mt(n);
        const word=n===23?"early":"day";
        const lemma=n===23?"oshb:4175":"oshb:3117";
        const src=v.source_tokens.flatMap(t=>t.components).filter(t=>t.lemma_id===lemma);
        const dst=v.layers.direct.tokens.filter(t=>t.surface.toLowerCase()===word);
        assert.equal(src.length,2);
        assert.equal(dst.length,2);
        for (let i=0;i<2;++i) {
            const h=highlight(v,dst[i].id);
            assert.ok(h.has(src[i].id)&&!h.has(src[1-i].id));
        }
    }
}
