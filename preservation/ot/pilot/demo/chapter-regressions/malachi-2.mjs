import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="mal-2-";
export function check({verses,correspondence}) {
    const all=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>all.get("mt/wlc/Mal/2/"+n),gr=n=>all.get("lxx/swete/Mal/2/"+n);
    for(let n=1;n<=17;++n) {
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]); assert.deepEqual(row.lxx,[gr(n).id]);
    }
    const direct=v=>v.layers.direct.text;
    const component=(v,s)=>v.source_tokens.flatMap(w=>w.components).find(c=>c.surface===s);
    const paired=(v,lemma)=>v.layers.direct.tokens.filter(t=>t.surface==="curse" && highlight(v,t.id).has(component(v,lemma).id));
    assert.equal(paired(gr(2),"ἐπικαταράσομαι").length,1);
    assert.equal(paired(gr(2),"καταράσομαι").length,1);
    assert.notEqual(paired(gr(2),"ἐπικαταράσομαι")[0].id,paired(gr(2),"καταράσομαι")[0].id);
    assert.match(direct(mt(3)),/rebuking the seed.*one will carry you/);
    assert.match(direct(gr(3)),/set apart the shoulder.*I will take you/);
    assert.match(direct(mt(4)),/with Levi,/); assert.match(direct(gr(4)),/with the Levites,/);
    assert.match(direct(mt(10)),/Do we not all have one father.*Did one God not create us/);
    assert.match(direct(gr(10)),/Did one God not create you.*Is there not one father/);
    assert.match(direct(mt(11)),/married a daughter of a foreign god/);
    assert.match(direct(gr(11)),/devoted himself to foreign gods/);
    assert.match(direct(mt(14)),/whom you have betrayed.*wife of your covenant/);
    assert.match(direct(gr(14)),/whom you abandoned.*wife of your covenant/);
    assert.match(direct(mt(15)),/did not one make it.*Offspring of God/);
    assert.match(direct(gr(15)),/he did not do good.*what else does God seek but offspring/i);
    assert.match(direct(mt(16)),/he hates sending away.*violence spreads over his garment/);
    assert.match(direct(gr(16)),/if, hating her, you send her away.*impiety will spread over your thoughts/);
    const conjunction=component(gr(16),"|λλὰ");
    assert.ok(conjunction);
    const translit=gr(16).layers.transliteration.tokens.find(t=>t.surface==="Alla");
    assert.ok(highlight(gr(16),translit.id).has(conjunction.id));
    assert.match(direct(mt(17)),/wearied Yahweh.*God of justice/);
    assert.match(direct(gr(17)),/provoke God.*God of righteousness/);
}
