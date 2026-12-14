import assert from "node:assert/strict";
import {highlight} from "../highlight.mjs";
export const mappingPrefix="mal-3-";
export function check({verses,correspondence}) {
    const byId=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>byId.get("mt/wlc/Mal/3/"+n),gr=(c,n)=>byId.get("lxx/swete/Mal/"+c+"/"+n);
    const end=[1,2,3,6,4,5];
    for(let n=1;n<=24;++n){
        const partner=n<=18?gr(3,n):gr(4,end[n-19]);
        const group=correspondence.find(m=>m.mapping_id===mappingPrefix+n);
        assert.deepEqual(group.mt,[mt(n).id]);
        assert.deepEqual(group.lxx,[partner.id]);
    }
    const native4=verses.filter(v=>v.id.startsWith("lxx/swete/Mal/4/"))
      .map(v=>v.native_reference).sort((a,b)=>a.localeCompare(b,"en",{numeric:true}));
    assert.deepEqual(native4,[1,2,3,4,5,6].map(n=>"Mal 4:"+n));
    const d=v=>v.layers.direct.text;
    assert.match(d(mt(1)),/clear a way/); assert.match(d(gr(3,1)),/look upon a way/);
    assert.match(d(mt(3)),/refine them like gold/); assert.match(d(gr(3,3)),/pour them like gold/);
    assert.match(d(mt(6)),/sons of Jacob.*not come to an end/); assert.doesNotMatch(d(gr(3,6)),/sons of Jacob/);
    assert.match(d(gr(3,7)),/sons of Jacob.*injustices of your fathers/);
    const occ=(v,s)=>v.source_tokens.flatMap(t=>t.components).filter(c=>c.surface===s);
    const striking=gr(3,5);
    const strikeTarget=striking.layers.direct.tokens.find(t=>t.surface==="striking");
    assert.ok(["κονου","λίζοντας"].every(s=>highlight(striking,strikeTarget.id).has(occ(striking,s)[0].id)));
    const seven=gr(3,7);
    assert.match(seven.source_text,/¹ἀπὸ.*τῶνπατέρων/);
    const figure=seven.source_tokens.find(t=>t.surface.includes("¹"));
    assert.ok(figure && figure.components.length===0 && !seven.edges.some(e=>e.source_ids.includes(figure.id)));
    const fathers=seven.layers.direct.tokens.find(t=>t.surface==="fathers");
    assert.ok(highlight(seven,fathers.id).has(occ(seven,"πατέρων")[0].id));
    assert.ok(occ(seven,"τῶν").length===2 && !occ(seven,"τῶν").some(c=>highlight(seven,fathers.id).has(c.id)));
    assert.match(d(mt(10)),/^Bring all the tithe/); assert.match(d(gr(3,10)),/you brought in all dues/);
    assert.match(d(mt(16)),/book of remembrance was written/);
    assert.match(d(gr(3,16)),/he wrote a book of remembrance/);
    assert.match(d(mt(19)),/all the arrogant/); assert.match(d(gr(4,1)),/all the foreigners/);
    assert.match(d(mt(20)),/calves from the stall/); assert.match(d(gr(4,2)),/calves released from bonds/);
    assert.match(d(mt(22)),/Remember the instruction of Moses/); assert.match(d(gr(4,6)),/Remember the law of Moses/);
    assert.match(d(mt(23)),/Elijah the prophet/); assert.match(d(gr(4,4)),/Elijah the Tishbite/);
    assert.match(d(mt(24)),/heart of children toward their fathers/); assert.match(d(gr(4,5)),/heart of a person to his neighbor/);
}
