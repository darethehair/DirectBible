import assert from "node:assert/strict";
import { highlight } from "../highlight.mjs";
export const mappingPrefix="amos-1-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Amos/1/"+n);
    const gr=n=>ids.get("lxx/swete/Amos/1/"+n);
    for(let n=1;n<=15;++n) {
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);
        assert.deepEqual(row.lxx,[gr(n).id]);
    }
    for(const [v,rx] of [
        [mt(1),/sheep breeders.*concerning Israel/],[gr(1),/Akkareim.*concerning Jerusalem/],
        [mt(3),/threshing sledges of iron/],[gr(3),/iron saws/],
        [mt(4),/palaces of Ben-Hadad/],[gr(4),/foundations of the son of Hader/],
        [mt(5),/exile to Kir/],[gr(5),/Harran.*taken captive/],
        [mt(6),/entire body of exiles/],[gr(6),/captivity of Solomon/],
        [mt(11),/destroyed his compassion/],[gr(11),/mistreated a mother/],
        [mt(15),/their king.*his officials/],[gr(15),/her kings.*their priests.*their rulers/]
    ]) assert.match(v.layers.direct.text,rx);
    for(const [v,lemma] of [[mt(3),"oshb:5921 a"],[gr(3),"pilot-grc:ἐπί"]]) {
        const src=v.source_tokens.flatMap(t=>t.components).filter(t=>t.lemma_id===lemma);
        const dst=v.layers.direct.tokens.filter(t=>t.surface.toLowerCase()==="for").slice(0,2);
        assert.ok(src.length>=2);
        assert.equal(dst.length,2);
        for(let i=0;i<2;++i) for(let j=0;j<src.length;++j) {
            assert.equal(highlight(v,dst[i].id).has(src[j].id),i===j);
        }
    }
}
