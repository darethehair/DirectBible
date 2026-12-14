import assert from "node:assert/strict";
import { highlight } from "../highlight.mjs";
export const mappingPrefix="amos-3-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Amos/3/"+n),gr=n=>ids.get("lxx/swete/Amos/3/"+n);
    for(let n=1;n<=15;++n) {
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);
        assert.deepEqual(row.lxx,[gr(n).id]);
    }
    for(const [v,rx] of [
        [mt(3),/met by appointment/],[gr(3),/know one another/],
        [mt(7),/uncovers his counsel/],[gr(7),/reveals instruction/],
        [mt(9),/palaces in Ashdod.*mountains of Samaria/],[gr(9),/regions among the Assyrians.*mountain of Samaria/],
        [mt(11),/adversary/],[gr(11),/Tyre/],
        [mt(12),/the corner of a bed/],[gr(12),/priests in Damascus/],
        [mt(15),/house for winter.*come to an end/],[gr(15),/surrounding colonnade.*will be added/]
    ]) assert.match(v.layers.direct.text,rx);
    for(const [v,lemma,word] of [[mt(14),"oshb:6485 a","visit"],[gr(14),"pilot-grc:ἐκδικέω","avenge"]]) {
        const src=v.source_tokens.flatMap(t=>t.components).filter(t=>t.lemma_id===lemma);
        const dst=v.layers.direct.tokens.filter(t=>t.surface===word);
        assert.equal(src.length,2);
        assert.equal(dst.length,2);
        for(let i=0;i<2;++i) for(let j=0;j<2;++j)
            assert.equal(highlight(v,dst[i].id).has(src[j].id),i===j);
    }
}
