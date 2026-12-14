import assert from "node:assert/strict";
import { highlight } from "../highlight.mjs";
export const mappingPrefix="amos-2-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Amos/2/"+n),gr=n=>ids.get("lxx/swete/Amos/2/"+n);
    for(let n=1;n<=16;++n) {
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);
        assert.deepEqual(row.lxx,[gr(n).id]);
    }
    for(const [v,rx] of [
        [mt(2),/palaces of Kerioth.*die in uproar/],[gr(2),/foundations of its cities.*die in weakness/],
        [mt(7),/my holy name/],[gr(7),/the name of their god/],
        [mt(8),/garments taken in pledge beside every altar/],[gr(8),/garments with cords.*curtains next to the altar/],
        [mt(11),/your sons as prophets.*as Nazirites/],[gr(11),/young men for consecration/],
        [mt(13),/pressing down.*presses down loaded with sheaves/],[gr(13),/roll underneath.*rolls loaded with straw/],
        [mt(16),/will flee naked/],[gr(16),/find his heart.*the naked one will pursue/]
    ]) assert.match(v.layers.direct.text,rx);
    for(const [v,lemma,rx] of [[mt(13),"oshb:5781",/^press/],[gr(13),"pilot-grc:κυλίω",/^roll/]]) {
        const src=v.source_tokens.flatMap(t=>t.components).filter(t=>t.lemma_id===lemma);
        const dst=v.layers.direct.tokens.filter(t=>rx.test(t.surface));
        assert.equal(src.length,2);
        assert.equal(dst.length,2);
        for(let i=0;i<2;++i) for(let j=0;j<2;++j)
            assert.equal(highlight(v,dst[i].id).has(src[j].id),i===j);
    }
    const v=gr(10),src=v.source_tokens.flatMap(t=>t.components).find(t=>t.surface==="μ΄");
    assert.ok(src && highlight(v,v.layers.direct.tokens.find(t=>t.surface==="forty").id).has(src.id));
}
