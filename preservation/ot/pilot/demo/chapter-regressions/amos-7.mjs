import assert from "node:assert/strict";
import { highlight } from "../highlight.mjs";
export const mappingPrefix="amos-7-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Amos/7/"+n),gr=n=>ids.get("lxx/swete/Amos/7/"+n);
    for(let n=1;n<=17;++n) {
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);
        assert.deepEqual(row.lxx,[gr(n).id]);
    }
    for(const [v,rx] of [
        [mt(1),/late growth after the mowings/],[gr(1),/Gog the king/],
        [mt(3),/^Yahweh relented/],[gr(3),/^Relent, O Lord/],
        [mt(7),/wall built to a plumb line/],[gr(7),/adamantine wall/],
        [mt(9),/high places of Isaac/],[gr(9),/altars of laughter/],
        [mt(14),/I am not a prophet.*cattle herder/],[gr(14),/I was not a prophet.*goat herder/],
        [mt(16),/house of Isaac/],[gr(16),/house of Jacob/]
    ]) assert.match(v.layers.direct.text,rx);
    for(const [v,source,dstWord] of [
        [mt(7),t=>t.surface.includes("אֲנָ"),/^plumb$/i],
        [mt(8),t=>t.surface.includes("אֲנָ"),/^plumb$/i],
        [gr(8),t=>t.lemma_id==="pilot-grc:ἀδάμας",/^adamant$/i]
    ]) {
        const src=v.source_tokens.flatMap(t=>t.components).filter(source);
        const dst=v.layers.direct.tokens.filter(t=>dstWord.test(t.surface));
        assert.equal(src.length,2);
        assert.equal(dst.length,2);
        for(let i=0;i<2;++i) for(let j=0;j<2;++j)
            assert.equal(highlight(v,dst[i].id).has(src[j].id),i===j);
    }
}
