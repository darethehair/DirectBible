import assert from "node:assert/strict";
import { highlight } from "../highlight.mjs";

export const mappingPrefix="jonah-1-";

export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Jonah/1/"+n),gr=n=>ids.get("lxx/swete/Jonah/1/"+n);
    for(let n=1;n<=16;++n) {
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);
        assert.deepEqual(row.lxx,[gr(n).id]);
        assert.equal(row.relation,"equivalent");
    }
    for(const layer of ["literal","direct"]) {
        assert.match(gr(1).layers[layer].text,/Amittai/);
        assert.equal(gr(3).layers[layer].text.match(/Tarshish/g)?.length,3);
    }
    assert.match(gr(1).source_text,/Ἀμαθεὶ/);
    assert.match(gr(3).source_text,/Θαρσεὶς/);
    for(const [v,rx] of [
        [mt(2),/cry out against it.*their wickedness/],[gr(2),/proclaim in it.*the cry of its wickedness/],
        [mt(3),/paid its fare/],[gr(3),/paid his fare/],
        [mt(5),/fell fast asleep/],[gr(5),/was snoring/],
        [mt(9),/I am a Hebrew.*fear Yahweh/],[gr(9),/I am a servant of the Lord.*worship the Lord/],
        [mt(13),/rowed hard/],[gr(13),/strained to return/],
        [mt(16),/offered a sacrifice/],[gr(16),/offered sacrifices/]
    ]) assert.match(v.layers.direct.text,rx);
    for(const [v,a,b,da,db] of [
        [mt(16),/^יזבחו$/,/^זבח$/,"offered","sacrifice"],
        [gr(16),/^ἔθυσαν$/,/^θυσίας$/,"offered","sacrifices"]
    ]) {
        const source=v.source_tokens.flatMap(t=>t.components);
        const norm=t=>v.id.startsWith('mt/')?t.normalize('NFD').replace(/\p{M}/gu,''):t;
        const first=source.find(t=>a.test(norm(t.surface))),second=source.find(t=>b.test(norm(t.surface)));
        const target=v.layers.direct.tokens;
        const ha=highlight(v,target.find(t=>t.surface===da).id);
        const hb=highlight(v,target.find(t=>t.surface===db).id);
        assert.ok(first && second && ha.has(first.id) && !ha.has(second.id) &&
                  hb.has(second.id) && !hb.has(first.id));
    }
}
