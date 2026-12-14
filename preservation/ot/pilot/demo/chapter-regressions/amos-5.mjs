import assert from "node:assert/strict";
import { highlight } from "../highlight.mjs";
export const mappingPrefix="amos-5-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Amos/5/"+n),gr=n=>ids.get("lxx/swete/Amos/5/"+n);
    for(let n=1;n<=27;++n) {
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);
        assert.deepEqual(row.lxx,[gr(n).id]);
    }
    for(const [v,rx] of [
        [mt(5),/Beersheba/],[gr(5),/the well of the oath/],
        [mt(7),/justice into wormwood/],[gr(7),/placing judgment on high/],
        [mt(8),/the Pleiades and Orion/],[gr(8),/making all things and transforming/],
        [mt(15),/^Hate evil and love good/],[gr(15),/^We have hated the evil things and we have loved/],
        [mt(24),/a perennial stream/],[gr(24),/an impassable torrent/],
        [mt(26),/Sikkuth.*Kiyyun/],[gr(26),/tent of Moloch.*Raiphan/]
    ]) assert.match(v.layers.direct.text,rx);
    for(const [v,source,word] of [
        [mt(18),t=>t.lemma_id==="oshb:3117","day"],
        [gr(18),t=>t.lemma_id==="pilot-grc:ἡμέρα","day"],
        [gr(3),t=>t.surface==="ρ΄"||t.surface==="ρ","hundred"]
    ]) {
        const src=v.source_tokens.flatMap(t=>t.components).filter(source);
        const dst=v.layers.direct.tokens.filter(t=>t.surface===word);
        assert.equal(src.length,2);
        assert.equal(dst.length,2);
        for(let i=0;i<2;++i) for(let j=0;j<2;++j)
            assert.equal(highlight(v,dst[i].id).has(src[j].id),i===j);
    }
}
