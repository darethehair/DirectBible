import assert from "node:assert/strict";
import { highlight } from "../highlight.mjs";
export const mappingPrefix="joel-4-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Joel/4/"+n);
    const gr=n=>ids.get("lxx/swete/Joel/3/"+n);
    for(let n=1;n<=21;++n) {
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);
        assert.deepEqual(row.lxx,[gr(n).id]);
    }
    assert.match(mt(1).layers.direct.text,/restore the fortunes/);
    assert.deepEqual(mt(1).readings.map(r=>[r.display,r.ketiv.surface,r.ketiv.upstream_id,r.qere.surface,r.qere.upstream_id]),[["ketiv","אשוב","299by","אָשִׁ֛יב","29VRt"]]);
    assert.match(gr(1).layers.direct.text,/turn back the captivity/);
    assert.match(mt(8).layers.direct.text,/Sabeans/);
    assert.doesNotMatch(gr(8).layers.direct.text,/Sabeans/);
    assert.match(gr(8).layers.direct.text,/into captivity/);
    assert.match(gr(10).layers.direct.text,/I am strong/);
    assert.match(mt(14).layers.direct.text,/^Multitudes, multitudes/);
    assert.match(gr(14).layers.direct.text,/^Sounds resounded/);
    assert.match(mt(18).layers.direct.text,/wadi of the acacias/);
    assert.match(gr(18).layers.direct.text,/torrent bed of the rushes/);
    assert.match(mt(21).layers.direct.text,/clear their blood which I have not cleared/);
    assert.match(gr(21).layers.direct.text,/seek out their blood and I will by no means acquit/);
    for(const [v,word,source] of [
        [mt(14),"decision",t=>t.surface.includes("חָר")],
        [gr(14),"judgment",t=>t.lemma_id==="pilot-grc:δίκη"],
        [gr(18),"flow",t=>t.lemma_id==="pilot-grc:ῥέω"]
    ]) {
        const src=v.source_tokens.flatMap(t=>t.components).filter(source);
        const dst=v.layers.direct.tokens.filter(t=>t.surface===word);
        assert.equal(src.length,2);
        assert.equal(dst.length,2);
        for(let i=0;i<2;++i) {
            const h=highlight(v,dst[i].id);
            for(let j=0;j<2;++j) assert.equal(h.has(src[j].id),i===j);
        }
    }
}
