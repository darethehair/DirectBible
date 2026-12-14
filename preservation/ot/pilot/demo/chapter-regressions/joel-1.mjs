import assert from "node:assert/strict";
import { highlight } from "../highlight.mjs";
export const mappingPrefix="joel-1-";
export function check({verses,correspondence}) {
    const ids=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>ids.get("mt/wlc/Joel/1/"+n);
    const gr=n=>ids.get("lxx/swete/Joel/1/"+n);
    for(let n=1;n<=20;++n) {
        const row=correspondence.find(r=>r.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);
        assert.deepEqual(row.lxx,[gr(n).id]);
    }
    assert.match(mt(2).layers.direct.text,/in your days/);
    assert.match(gr(2).layers.direct.text,/in our days/);
    assert.match(mt(4).layers.direct.text,/the consuming locust ate/);
    assert.match(gr(4).layers.direct.text,/the blight devoured/);
    assert.match(mt(15).layers.direct.text,/destruction from Shaddai/);
    assert.match(gr(15).layers.direct.text,/distress from distress/);
    assert.match(mt(17).layers.direct.text,/Seed grains have shriveled/);
    assert.match(gr(17).layers.direct.text,/Heifers skipped about/);

    const split=gr(5);
    const [prefix,suffix]=split.source_tokens.flatMap(t=>t.components).filter(t=>["πί","νοντες"].includes(t.surface));
    const drinkers=split.layers.direct.tokens.find(t=>t.surface==="drinkers");
    assert.ok(highlight(split,drinkers.id).has(prefix.id)&&highlight(split,drinkers.id).has(suffix.id));

    const joined=gr(9);
    assert.ok(joined.source_text.startsWith("ἐξῆρταιθυσία"));
    const [verb,name]=joined.source_tokens.slice(0,2).map(t=>t.components[0]);
    assert.deepEqual([verb.surface,name.surface],["ἐξῆρται","θυσία"]);
    assert.equal(verb.end,name.start);
    const removes=joined.layers.direct.tokens.find(t=>t.surface==="removed");
    const sacrifice=joined.layers.direct.tokens.find(t=>t.surface==="Sacrifice");
    assert.ok(highlight(joined,removes.id).has(verb.id)&&!highlight(joined,removes.id).has(name.id));
    assert.ok(highlight(joined,sacrifice.id).has(name.id)&&!highlight(joined,sacrifice.id).has(verb.id));

    for (const [record,lemma,word] of [[mt(4),"oshb:398","ate"],[gr(4),"pilot-grc:κατεσθίω","devoured"]]) {
        const src=record.source_tokens.flatMap(t=>t.components).filter(t=>t.lemma_id===lemma);
        const dst=record.layers.direct.tokens.filter(t=>t.surface===word);
        assert.equal(src.length,3);
        assert.equal(dst.length,3);
        for (let i=0;i<3;++i) {
            const h=highlight(record,dst[i].id);
            for (let j=0;j<3;++j) assert.equal(h.has(src[j].id),i===j);
        }
    }
}
