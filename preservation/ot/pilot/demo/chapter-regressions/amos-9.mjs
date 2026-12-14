import assert from "node:assert/strict";
import { highlight } from "../highlight.mjs";
export const mappingPrefix="amos-9-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Amos/9/"+n),gr=n=>ids.get("lxx/swete/Amos/9/"+n);
    for(let n=1;n<=15;++n) {
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);
        assert.deepEqual(row.lxx,[gr(n).id]);
    }
    for(const [v,rx] of [
        [mt(1),/capital.*thresholds/],[gr(1),/place of atonement.*gateways/],
        [mt(2),/dig into Sheol/],[gr(2),/hide themselves in Hades/],
        [mt(6),/upper rooms.*structure/],[gr(6),/ascent.*promise/],
        [mt(7),/Philistines from Caphtor.*Aram from Kir/],[gr(7),/foreigners from Cappadocia.*Syrians from a pit/],
        [mt(11),/booth of David/],[gr(11),/tent of David/],
        [mt(12),/possess the remnant of Edom/],[gr(12),/remnants of humankind.*may seek out/],
        [mt(14),/restore the fortunes/],[gr(14),/turn back the captivity/]
    ]) assert.match(v.layers.direct.text,rx);
    assert.deepEqual(mt(6).readings.map(r=>[r.display,r.ketiv.upstream_id,r.qere.upstream_id]),[["ketiv","30zBj","30mM8"]]);
    for(const [v,word,re] of [[mt(11),"raise",/oshb:6965/],[gr(11),"raise",/pilot-grc:ἀνίστημι/],[gr(11),"rebuild",/pilot-grc:ἀνοικοδομέω/]]) {
        const src=v.source_tokens.flatMap(t=>t.components).filter(t=>re.test(t.lemma_id??""));
        const dst=v.layers.direct.tokens.filter(t=>t.surface===word);
        assert.equal(src.length,2);
        assert.equal(dst.length,2);
        for(let i=0;i<2;++i) for(let j=0;j<2;++j)
            assert.equal(highlight(v,dst[i].id).has(src[j].id),i===j);
    }
}
