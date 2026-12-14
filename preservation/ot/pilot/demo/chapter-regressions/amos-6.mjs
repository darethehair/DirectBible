import assert from "node:assert/strict";
import { highlight } from "../highlight.mjs";
export const mappingPrefix="amos-6-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Amos/6/"+n),gr=n=>ids.get("lxx/swete/Amos/6/"+n);
    for(let n=1;n<=14;++n) {
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);
        assert.deepEqual(row.lxx,[gr(n).id]);
    }
    for(const [v,rx] of [
        [mt(1),/at ease in Zion/],[gr(1),/despising Zion/],
        [mt(3),/seat of violence/],[gr(3),/false Sabbaths/],
        [mt(6),/drinking wine from bowls/],[gr(6),/drinking the strained wine/],
        [mt(7),/revel of those sprawling/],[gr(7),/neighing of horses/],
        [mt(12),/justice into poison/],[gr(12),/judgment into anger/],
        [mt(13),/Lo-debar.*Karnaim/],[gr(13),/nothing.*horns/],
        [mt(14),/Lebo-hamath.*wadi of the Arabah/],[gr(14),/Hamath.*torrent of the western regions/]
    ]) assert.match(v.layers.direct.text,rx);
    const v=gr(10),src=v.source_tokens.flatMap(t=>t.components);
    assert.match(v.source_text,/^καὶλήμψονται /);
    assert.deepEqual(src.slice(0,2).map(t=>t.surface),["καὶ","λήμψονται"]);
    for(const [word,a,b] of [["And",0,1],["take",1,0]]) {
        const h=highlight(v,v.layers.direct.tokens.find(t=>t.surface===word).id);
        assert.ok(h.has(src[a].id));
        assert.ok(!h.has(src[b].id));
    }
    const w=gr(14),h=highlight(w,w.layers.direct.tokens.find(t=>t.surface==="oppress").id);
    for(const surface of ["ἐκθλί","ψουσιν"]) {
        const slot=w.source_tokens.flatMap(t=>t.components).find(t=>t.surface===surface);
        assert.ok(slot && h.has(slot.id));
    }
}
