import assert from "node:assert/strict";
export const mappingPrefix="hos-14-";
export function check({verses,correspondence}) {
    const byId=new Map(verses.map(v=>[v.id,v]));
    const mt=n=>byId.get("mt/wlc/Hos/14/"+n);
    const gr=n=>byId.get("lxx/swete/Hos/14/"+n);
    for (let n=1;n<=10;++n) {
        const row=correspondence.find(m=>m.mapping_id===mappingPrefix+n);
        assert.deepEqual(row.mt,[mt(n).id]);
        assert.deepEqual(row.lxx,[gr(n).id]);
    }
    assert.match(mt(1).layers.direct.text,/Samaria will bear guilt/);
    assert.match(gr(1).layers.direct.text,/Samaria will be destroyed/);
    assert.match(mt(3).layers.direct.text,/bulls with our lips/);
    assert.match(gr(3).layers.direct.text,/the fruit of our lips/);
    assert.match(mt(5).layers.direct.text,/heal their turning away/);
    assert.match(gr(5).layers.direct.text,/heal their dwellings/);
    assert.match(mt(8).layers.direct.text,/revive grain/);
    assert.match(gr(8).layers.direct.text,/become drunk on grain/);
    assert.match(mt(9).layers.direct.text,/flourishing cypress/);
    assert.match(gr(9).layers.direct.text,/thickly growing juniper/);
}
