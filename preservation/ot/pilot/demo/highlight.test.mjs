import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { gunzipSync } from "node:zlib";
import { loadCorpusIndex } from "./corpus.mjs";
import { highlight } from "./highlight.mjs";
import { checkUnicodeSpans, checkOccurrenceAccounting } from "./record-checks.mjs";
import { runPublishedChapterRegressions } from "./run-published-chapter-regressions.mjs";
import { checkChapterRegressions } from "./chapter-checks.mjs";

const inputPath = process.argv[2];
const input = JSON.parse(readFileSync(inputPath, "utf8"));
const { verses, correspondence, language_fixture } = input.format === 1
    ? await loadCorpusIndex(input, file => JSON.parse(gunzipSync(readFileSync(join(dirname(inputPath), file)))))
    : input; // Small local fixture only.
// Match the first record exactly as Array.find would, without rescanning the corpus.
const idIndex = new Map();
for (const verse of verses) if (!idIndex.has(verse.id)) idIndex.set(verse.id, verse);
const [mt, lxx] = verses;
function check(verse, selected, expected) {
    const qualify = suffix => `${verse.id}/${suffix}`;
    assert.deepEqual(highlight(verse, qualify(selected)), new Set(expected.map(qualify)));
}
check(mt, "src/01TSc/1", ["src/01TSc/1", "transliteration/6", "literal/5", "direct/6"]);
check(mt, "direct/6", ["src/01TSc/1", "transliteration/6", "literal/5", "direct/6"]);
check(mt, "direct/7", ["src/01TSc/2", "transliteration/7", "literal/6", "direct/7"]);
check(mt, "src/01k5P/1", ["src/01k5P/1", "transliteration/8", "literal/7", "direct/8"]);
check(mt, "src/01k5P/2", ["src/01k5P/2", "transliteration/9"]);
check(mt, "direct/2", []);
check(lxx, "literal/4", ["src/4/1", "transliteration/4", "literal/4"]);
check(lxx, "direct/6", ["src/6/1", "transliteration/6", "literal/6", "direct/6"]);

if (verses.length > 2) {
    const [, , mt2, , mt3, lxx3] = verses;
    const lay = mt2.layers.direct.tokens.find(token => token.surface === "lay");
    assert.deepEqual(highlight(mt2, lay.id), new Set());
    check(mt2, "src/01qNN/1", ["src/01qNN/1", "transliteration/10", "literal/10", "direct/11"]);
    check(mt3, "src/01W26/1", ["src/01W26/1", "transliteration/5", "literal/7", "direct/9"]);
    check(lxx3, "src/6/1", ["src/6/1", "transliteration/6", "literal/9", "direct/7"]);
    check(lxx3, "direct/6", [
        "src/5/1", "transliteration/5", "literal/5", "literal/6", "literal/7", "literal/8",
        "direct/6", "direct/8", "direct/9", "direct/10",
    ]);
    assert.ok(mt2.source_text.includes("עַל־פְּנֵ֣י"));
}
if (verses.length >= 20) {
    const [, , , , , , mt4, , , , , , , , mt8, lxx8, , lxx9] = verses;
    const direct = (verse, word) => verse.layers.direct.tokens.filter(token => token.surface === word);
    const [firstLight, secondLight] = direct(mt4, "light");
    assert.ok(!highlight(mt4, firstLight.id).has(secondLight.id));
    assert.ok(!highlight(mt4, secondLight.id).has(firstLight.id));
    assert.equal(direct(mt8, "good").length, 0);
    assert.equal(direct(lxx8, "good").length, 1);
    const [firstWater, secondWater] = direct(lxx9, "water");
    assert.ok(!highlight(lxx9, firstWater.id).has(secondWater.id));
    assert.ok(!highlight(lxx9, secondWater.id).has(firstWater.id));
}
if (verses.length >= 54) {
    for (const verse of verses.slice(52, 54)) {
        const direct = verse.layers.direct.tokens;
        const him = direct.find(token => token.surface === "him");
        const them = direct.find(token => token.surface === "them");
        assert.ok(!highlight(verse, him.id).has(them.id));
        assert.ok(!highlight(verse, them.id).has(him.id));
        const verbs = direct.filter(token => ["created", "made"].includes(token.surface));
        assert.equal(verbs.length, 3);
        for (const verb of verbs) {
            assert.equal(verbs.filter(other => highlight(verse, verb.id).has(other.id)).length, 1);
        }
    }
}
for (const verse of language_fixture ? [...verses, language_fixture] : verses) {
    checkUnicodeSpans(verse);
}
console.log(`Exact highlight sets and Unicode spans passed for ${verses.length} verse records.`);

if (verses.length >= 62) {
    assert.equal(new Set(verses.map(verse => verse.id)).size, verses.length);
    for (const verse of language_fixture ? [...verses, language_fixture] : verses) {
        checkOccurrenceAccounting(verse);
    }
    const swete31 = verses[61];
    assert.equal(swete31.source_text.match(/ἡμέρα/g).length, 2);
    assert.equal(swete31.layers.direct.tokens.filter(token => token.surface === "day").length, 1);
    console.log("Full chapter-batch occurrence accounting and supplied-word checks passed.");
}

if (verses.length >= 68) {
    const mt = idIndex.get("mt/wlc/Gen/2/2");
    const lxx = idIndex.get("lxx/swete/Gen/2/2");
    const ordinals = verse => verse.layers.direct.tokens.filter(token =>
        token.surface === "sixth" || token.surface === "seventh");
    assert.deepEqual(ordinals(mt).map(token => token.surface), ["seventh", "seventh"]);
    assert.deepEqual(ordinals(lxx).map(token => token.surface), ["sixth", "seventh"]);
    for (const verse of [mt, lxx]) {
        const [first, second] = ordinals(verse);
        assert.ok(!highlight(verse, first.id).has(second.id));
        assert.ok(!highlight(verse, second.id).has(first.id));
    }
}

if (verses.length >= 112) {
    const greek = idIndex.get("lxx/swete/Gen/3/1/p1");
    assert.ok(greek);
    assert.equal(greek.native_reference, "Gen 3:1 (paragraph 1)");
    assert.ok(greek.layers.direct.text.includes("were naked"));
    assert.ok(!greek.source_text.includes("ὄφις"));
}

if (verses.length >= 112) {
    const greek = idIndex.get("lxx/swete/Gen/2/19");
    const target = greek.layers.direct.tokens.find(token => token.surface === "whatever");
    const edge = greek.edges.find(item => item.target_ids.includes(target.id));
    assert.deepEqual(edge.source_ids.map(id => id.split("/").slice(-2).join("/")),
        ["31/1", "32/1", "33/1"]);
    for (const id of edge.source_ids) {
        assert.ok(highlight(greek, id).has(target.id));
        assert.ok(highlight(greek, target.id).has(id));
    }
}

if (verses.length >= 118) {
    const first = idIndex.get("lxx/swete/Gen/3/1/p1");
    const second = idIndex.get("lxx/swete/Gen/3/1/p2");
    assert.ok(first && second);
    assert.ok(!first.source_text.includes("ὄφις"));
    assert.ok(second.source_text.includes("ὄφις"));
    assert.ok(!second.source_text.includes("γυμνοί"));
    const death = idIndex.get("mt/wlc/Gen/3/3");
    const suffix = death.source_tokens.at(-2).components.at(-1);
    assert.equal(suffix.morphology, "Sn");
    assert.equal(suffix.lemma_id, null);
    assert.ok(![...highlight(death, suffix.id)].some(id => id.includes("/direct/")));
}

if (verses.length >= 126) {
    for (const [id, expected] of [
        ["mt/wlc/Gen/3/6", "he ate"],
        ["lxx/swete/Gen/3/6", "they ate"],
    ]) {
        const verse = idIndex.get(id);
        assert.ok(verse.layers.direct.text.endsWith(expected + "."));
        const verbs = verse.layers.direct.tokens.filter(token => token.surface === "ate");
        assert.equal(verbs.length, 2);
        assert.ok(!highlight(verse, verbs[1].id).has(verbs[0].id));
    }
}

if (language_fixture) {
    const words = language_fixture.source_tokens.filter(token => token.kind === "word");
    assert.deepEqual(words.map(word => word.language), [
        "hbo", "hbo", "hbo", "hbo", "arc", "arc", "arc", "arc", "arc", "arc", "arc", "arc",
    ]);
    assert.equal(words[3].upstream_id, "27gc8");
    assert.equal(words[4].upstream_id, "27Lsp");
    const [reading] = language_fixture.readings;
    assert.equal(reading.display, "ketiv");
    assert.ok(language_fixture.source_text.includes(reading.ketiv.surface));
    assert.equal(reading.qere.upstream_id, "27ExP");
    assert.equal(reading.qere.language, "arc");
    const [prefix, ending] = words[4].components;
    const direct = [...highlight(language_fixture, prefix.id)].filter(id => id.includes("/direct/"));
    assert.deepEqual(direct.map(id => language_fixture.layers.direct.tokens
        .find(token => token.id === id).surface), ["O", "king"]);
    assert.ok(![...highlight(language_fixture, ending.id)].some(id => id.includes("/direct/")));
}

if (verses.length >= 170) {
    const mt = idIndex.get("mt/wlc/Gen/4/5");
    const lxx = idIndex.get("lxx/swete/Gen/4/5");
    assert.match(mt.layers.direct.text, /became very angry/);
    assert.match(lxx.layers.direct.text, /grieved Cain greatly/);
    for (const verse of [mt, lxx]) {
        const [first, last] = verse.layers.direct.tokens.filter(token => token.surface === "Cain");
        assert.ok(!highlight(verse, first.id).has(last.id));
        assert.ok(!highlight(verse, last.id).has(first.id));
    }
}

if (verses.length >= 276) {
    const find = id => idIndex.get(id);
    for (const [tradition, number, age] of [
        ["mt/wlc", 3, "130"], ["lxx/swete", 3, "230"],
        ["mt/wlc", 28, "182"], ["lxx/swete", 28, "188"],
        ["mt/wlc", 31, "777"], ["lxx/swete", 31, "753"],
    ]) {
        const verse = find(`${tradition}/Gen/5/${number}`);
        const target = verse.layers.direct.tokens.find(token => token.surface === age);
        const years = verse.layers.direct.tokens.find(token => token.surface === "years");
        const sources = [...highlight(verse, target.id)].filter(id => id.includes("/src/"));
        assert.ok(sources.length > 1);
        assert.ok(!highlight(verse, target.id).has(years.id));
        for (const id of sources) assert.ok(highlight(verse, id).has(target.id));
    }
    assert.match(find("mt/wlc/Gen/5/24").layers.direct.text, /walked with God/);
    assert.match(find("lxx/swete/Gen/5/24").layers.direct.text, /pleased God/);
    const greek = find("lxx/swete/Gen/6/1/p1");
    assert.equal(greek.native_reference, "Gen 6:1 (paragraph 1)");
    assert.ok(!greek.source_text.includes("ἤρξαντο"));
    for (const [verse, name] of [[find("mt/wlc/Gen/5/32"), "Noah"], [greek, "Noe"]]) {
        const names = verse.layers.direct.tokens.filter(token => token.surface === name);
        assert.equal(names.length, 2);
        for (const [first, second] of [names, [...names].reverse()]) {
            assert.ok(!highlight(verse, first.id).has(second.id));
        }
    }
}

if (verses.length >= 320) {
    const find = id => idIndex.get(id);
    const greek = find("lxx/swete/Gen/6/1/p2");
    assert.equal(greek.native_reference, "Gen 6:1 (paragraph 2)");
    assert.ok(greek.source_text.includes("ἤρξαντο"));
    assert.ok(!greek.source_text.includes("Νῶε"));

    const angels = find("lxx/swete/Gen/6/2");
    const words = angels.layers.direct.tokens;
    const god = words.find(token => token.surface === "God");
    const angel = words.find(token => token.surface === "angels");
    assert.deepEqual(highlight(angels, god.id), new Set());
    check(angels, angel.id.slice(angels.id.length + 1), [
        "src/4/1", "transliteration/4", "literal/4", angel.id.slice(angels.id.length + 1),
    ]);

    const roof = find("mt/wlc/Gen/6/16");
    const direction = roof.source_tokens.find(token => token.upstream_id === "01EZX");
    const suffix = direction.components.at(-1);
    assert.equal(suffix.morphology, "Sd");
    assert.equal(suffix.lemma_id, null);
    const above = roof.layers.direct.tokens.find(token => token.surface === "above");
    assert.ok(highlight(roof, above.id).has(direction.components[2].id));
    assert.ok(!highlight(roof, above.id).has(suffix.id));
    assert.ok(![...highlight(roof, suffix.id)].some(id => id.includes("/direct/")));

    for (const id of ["mt/wlc/Gen/6/9", "lxx/swete/Gen/6/9"]) {
        const verse = find(id);
        const name = id.startsWith("mt/") ? "Noah" : "Noe";
        const names = verse.layers.direct.tokens.filter(token => token.surface === name);
        assert.equal(names.length, 3);
        for (const selected of names) {
            const targets = highlight(verse, selected.id);
            const sources = [...targets].filter(target => target.includes("/src/"));
            assert.equal(sources.length, 1);
            assert.ok(highlight(verse, sources[0]).has(selected.id));
            for (const other of names.filter(token => token !== selected)) {
                assert.ok(!targets.has(other.id));
            }
        }
    }

    const mt = find("mt/wlc/Gen/6/14");
    const lxx = find("lxx/swete/Gen/6/14");
    assert.match(mt.layers.direct.text, /gopher wood.*compartments/);
    assert.match(lxx.layers.direct.text, /squared timbers.*nests/);
}

if (verses.length >= 368) {
    const find = id => idIndex.get(id);
    for (const [id, ordinal, expected] of [
        ["mt/wlc/Gen/7/11", "seventeenth", 2],
        ["lxx/swete/Gen/7/11", "twenty-seventh", 3],
    ]) {
        const verse = find(id);
        const date = verse.layers.direct.tokens.find(token => token.surface === ordinal);
        const targets = highlight(verse, date.id);
        const sources = [...targets].filter(target => target.includes("/src/"));
        assert.equal(sources.length, expected);
        for (const source of sources) assert.ok(highlight(verse, source).has(date.id));
        for (const word of verse.layers.direct.tokens.filter(token => token.surface === "month")) {
            assert.ok(!targets.has(word.id));
        }
    }
    assert.match(find("mt/wlc/Gen/7/11").layers.direct.text, /second month/);
    assert.doesNotMatch(find("lxx/swete/Gen/7/11").layers.direct.text, /second month/);

    const greek = find("lxx/swete/Gen/7/17");
    const [supplied, present] = greek.layers.direct.tokens.filter(token => token.surface === "forty");
    assert.deepEqual(highlight(greek, supplied.id), new Set());
    assert.ok(highlight(greek, present.id).has("lxx/swete/Gen/7/17/src/10/1"));
    assert.ok(!highlight(greek, present.id).has(supplied.id));

    const birds = find("lxx/swete/Gen/7/8");
    const [first, second] = birds.layers.direct.tokens.filter(token => token.surface === "birds");
    assert.ok(highlight(birds, first.id).has("lxx/swete/Gen/7/8/src/4/1"));
    assert.ok(highlight(birds, second.id).has("lxx/swete/Gen/7/8/src/21/1"));
    assert.ok(!highlight(birds, first.id).has(second.id));
    assert.ok(!highlight(birds, second.id).has(first.id));
    const all = birds.layers.direct.tokens.find(token => token.surface === "all");
    assert.ok(highlight(birds, all.id).has("lxx/swete/Gen/7/8/src/24/1"));
    assert.ok(highlight(birds, all.id).has("lxx/swete/Gen/7/8/src/25/1"));
}

if (verses.length >= 412) {
    const find = id => idIndex.get(id);
    const hebrew = find("mt/wlc/Gen/8/7");
    const greek = find("lxx/swete/Gen/8/7");
    assert.match(hebrew.layers.direct.text, /went out and back/);
    assert.match(greek.layers.direct.text, /did not return/);
    const not = greek.layers.direct.tokens.find(token => token.surface === "not");
    const returned = greek.layers.direct.tokens.find(token => token.surface === "return");
    const selected = highlight(greek, not.id);
    assert.ok(selected.has("lxx/swete/Gen/8/7/src/13/1"));
    assert.ok(!selected.has(returned.id));

    const mountains = find("mt/wlc/Gen/8/5");
    const [first, second] = mountains.layers.direct.tokens.filter(token => token.surface === "tenth");
    assert.ok(!highlight(mountains, first.id).has(second.id));
    assert.ok(!highlight(mountains, second.id).has(first.id));
    assert.match(find("lxx/swete/Gen/8/5").layers.direct.text, /eleventh month/);

    const bring = find("mt/wlc/Gen/8/17");
    const [reading] = bring.readings;
    assert.equal(reading.display, "ketiv");
    assert.equal(reading.ketiv.upstream_id, "01Pdv");
    assert.equal(reading.ketiv.language, "hbo");
    assert.equal(reading.qere.upstream_id, "01S7t");
    assert.equal(reading.qere.language, "hbo");
    assert.ok(bring.source_text.includes(reading.ketiv.surface));
    assert.ok(!bring.source_text.includes(reading.qere.surface));
    const command = bring.layers.direct.tokens.find(token => token.surface === "Bring");
    assert.ok(highlight(bring, command.id).has("mt/wlc/Gen/8/17/src/01Pdv/1"));

    const seasons = find("lxx/swete/Gen/8/22");
    assert.match(seasons.layers.direct.text, /summer and spring/);
    assert.ok(seasons.source_text.endsWith("κατα- IX"));
    const marker = seasons.source_tokens.at(-1);
    assert.equal(marker.kind, "punctuation");
    assert.equal(marker.language, null);
    const cease = seasons.layers.direct.tokens.find(token => token.surface === "cease");
    assert.deepEqual(highlight(seasons, cease.id), new Set());
    assert.match(find("mt/wlc/Gen/8/22").layers.direct.text, /summer and winter/);
}

if (verses.length >= 470) {
    const find = id => idIndex.get(id);
    const opening = find("lxx/swete/Gen/9/1");
    assert.ok(opening.source_text.startsWith("IXκαὶ"));
    assert.equal(opening.source_tokens[0].kind, "punctuation");
    assert.equal(opening.source_tokens[0].language, null);
    assert.equal(opening.source_tokens[1].surface, "καὶ");

    for (const [id, expected] of [["lxx/swete/Gen/9/8", "Noe"], ["lxx/swete/Gen/9/9", "covenant"]]) {
        const verse = find(id);
        const supplied = verse.layers.direct.tokens.find(token => token.surface === expected);
        assert.deepEqual(highlight(verse, supplied.id), new Set());
    }

    for (const tradition of ["mt/wlc", "lxx/swete"]) {
        const verse = find(`${tradition}/Gen/9/23`);
        const [first, second] = verse.layers.direct.tokens.filter(token => token.surface === "nakedness");
        assert.ok(first && second);
        assert.ok(!highlight(verse, first.id).has(second.id));
        assert.ok(!highlight(verse, second.id).has(first.id));
    }

    const speech = find("lxx/swete/Gen/9/26");
    assert.ok(speech.source_text.includes("Εὐλογητὸς"));
    assert.match(speech.layers.direct.text, /Canaan will be his servant/);
    assert.match(find("lxx/swete/Gen/9/27").layers.direct.text, /Canaan become their servant/);

    for (const [id, expected, count] of [
        ["mt/wlc/Gen/9/28", "350", 4], ["lxx/swete/Gen/9/28", "300", 1],
        ["mt/wlc/Gen/9/29", "950", 4], ["lxx/swete/Gen/9/29", "950", 2],
    ]) {
        const verse = find(id);
        const age = verse.layers.direct.tokens.find(token => token.surface === expected);
        const targets = highlight(verse, age.id);
        const sources = [...targets].filter(target => target.includes("/src/"));
        assert.equal(sources.length, count);
        for (const source of sources) assert.ok(highlight(verse, source).has(age.id));
    }
}

if (verses.length >= 534) {
    const find = id => idIndex.get(id);
    const lineage = find("lxx/swete/Gen/10/24");
    const [first, second] = lineage.layers.direct.tokens.filter(token => token.surface === "Kainam");
    assert.ok(first && second);
    assert.ok(highlight(lineage, first.id).has("lxx/swete/Gen/10/24/src/5/1"));
    assert.ok(highlight(lineage, second.id).has("lxx/swete/Gen/10/24/src/7/1"));
    assert.ok(!highlight(lineage, first.id).has(second.id));
    assert.ok(!highlight(lineage, second.id).has(first.id));
    assert.doesNotMatch(find("mt/wlc/Gen/10/24").layers.direct.text, /Kainam/);

    const greek = find("lxx/swete/Gen/10/20");
    const name = greek.layers.direct.tokens.find(token => token.surface === "Ham");
    assert.deepEqual(highlight(greek, name.id), new Set());
    assert.match(find("lxx/swete/Gen/10/8").layers.direct.text, /a giant/);
    assert.match(find("mt/wlc/Gen/10/8").layers.direct.text, /a mighty man/);
}

if (verses.length >= 598) {
    const find = id => idIndex.get(id);
    const babel = find("mt/wlc/Gen/11/9");
    const confusion = find("lxx/swete/Gen/11/9");
    assert.match(babel.layers.direct.text, /Babel/);
    assert.match(confusion.layers.direct.text, /Confusion/);
    const tower = find("lxx/swete/Gen/11/4");
    const build = tower.layers.direct.tokens.find(token => token.surface === "build");
    assert.deepEqual(highlight(tower, build.id), new Set());
    const marker = tower.source_tokens.find(token => token.surface.trim() === "L");
    assert.equal(marker.kind, "punctuation");

    const invitation = find("mt/wlc/Gen/11/7");
    const word = invitation.source_tokens.find(token => token.upstream_id === "01v6S");
    const suffix = word.components.at(-1);
    assert.equal(suffix.morphology, "Sh");
    assert.equal(suffix.lemma_id, null);
    const come = invitation.layers.direct.tokens.find(token => token.surface === "Come");
    assert.ok(highlight(invitation, come.id).has(word.components[0].id));
    assert.ok(!highlight(invitation, come.id).has(suffix.id));

    for (const [id, amount, count] of [
        ["mt/wlc/Gen/11/12", "35", 3], ["lxx/swete/Gen/11/12", "135", 3],
        ["mt/wlc/Gen/11/17", "430", 4], ["lxx/swete/Gen/11/17", "370", 2],
    ]) {
        const verse = find(id);
        const age = verse.layers.direct.tokens.find(token => token.surface === amount);
        const targets = highlight(verse, age.id);
        assert.equal([...targets].filter(target => target.includes("/src/")).length, count);
    }
    const genealogy = find("lxx/swete/Gen/11/13");
    const names = genealogy.layers.direct.tokens.filter(token => token.surface === "Kainan");
    assert.equal(names.length, 3);
    for (const name of names) {
        const targets = highlight(genealogy, name.id);
        assert.equal(names.filter(other => targets.has(other.id)).length, 1);
    }
}

if (verses.length >= 638) {
    const find = id => idIndex.get(id);
    const hebrew = find("mt/wlc/Gen/12/4");
    const greek = find("lxx/swete/Gen/12/4");
    assert.match(hebrew.layers.direct.text, /75 years old/);
    assert.match(greek.layers.direct.text, /five years old/);
    const num = greek.layers.direct.tokens.find(token => token.surface === "five");
    assert.ok(highlight(greek, num.id).has("lxx/swete/Gen/12/4/src/15/1"));

    const promise = find("lxx/swete/Gen/12/2");
    const [linked, supplied] = promise.layers.direct.tokens.filter(token => token.surface === "bless");
    assert.ok(highlight(promise, linked.id).has("lxx/swete/Gen/12/2/src/8/1"));
    assert.deepEqual(highlight(promise, supplied.id), new Set());
    assert.ok(!highlight(promise, linked.id).has(supplied.id));

    assert.match(find("mt/wlc/Gen/12/16").layers.direct.text, /female donkeys/);
    assert.match(find("lxx/swete/Gen/12/16").layers.direct.text, /mules/);
    assert.match(find("lxx/swete/Gen/12/20").layers.direct.text, /Lot with him/);
}

if (verses.length >= 674) {
    const find = id => idIndex.get(id);
    const tent = find("mt/wlc/Gen/13/3");
    const [reading] = tent.readings;
    assert.equal(reading.ketiv.upstream_id, "0188E");
    assert.equal(reading.qere.upstream_id, "01Gdj");
    assert.ok(tent.source_text.includes(reading.ketiv.surface));
    const owner = tent.layers.direct.tokens.filter(token => token.surface === "his").at(-1);
    assert.ok(highlight(tent, owner.id).has("mt/wlc/Gen/13/3/src/0188E/2"));
    assert.ok(!highlight(tent, owner.id).has("mt/wlc/Gen/13/3/src/0188E/1"));

    assert.match(find("mt/wlc/Gen/13/4").layers.direct.text, /altar/);
    assert.match(find("lxx/swete/Gen/13/4").layers.direct.text, /tent/);
    const region = find("lxx/swete/Gen/13/10");
    const saw = region.layers.direct.tokens.find(token => token.surface === "saw");
    assert.deepEqual(highlight(region, saw.id), new Set());

    assert.doesNotMatch(find("mt/wlc/Gen/13/17").layers.direct.text, /offspring/);
    const greek = find("lxx/swete/Gen/13/17");
    const offspring = greek.layers.direct.tokens.find(token => token.surface === "offspring");
    assert.ok(highlight(greek, offspring.id).has("lxx/swete/Gen/13/17/src/20/1"));
}

if (verses.length >= 722) {
    const find = id => idIndex.get(id);
    assert.match(find("mt/wlc/Gen/14/16").layers.direct.text, /all the possessions/);
    const greek = find("lxx/swete/Gen/14/16");
    const horses = greek.layers.direct.tokens.find(token => token.surface === "horses");
    assert.ok(highlight(greek, horses.id).has("lxx/swete/Gen/14/16/src/5/1"));

    const number = find("mt/wlc/Gen/14/14");
    const men = number.layers.direct.tokens.find(token => token.surface === "318");
    assert.equal([...highlight(number, men.id)].filter(id => id.includes("/src/")).length, 5);

    const offering = find("mt/wlc/Gen/14/18");
    const name = offering.layers.direct.tokens.find(token => token.surface === "Melchizedek");
    const links = [...highlight(offering, name.id)].filter(id => id.includes("/src/"));
    assert.equal(links.length, 2);
    for (const link of links) assert.ok(highlight(offering, link).has(name.id));

    const oath = find("lxx/swete/Gen/14/22");
    const supplied = oath.layers.direct.tokens.find(token => token.surface === "made");
    assert.deepEqual(highlight(oath, supplied.id), new Set());
}

if (verses.length >= 761) {
    const find = id => idIndex.get(id);
    const land = correspondence.find(mapping => mapping.mapping_id === "gen-15-18");
    assert.deepEqual(land.mt, [18, 19, 20, 21].map(n => `mt/wlc/Gen/15/${n}`));
    assert.deepEqual(land.lxx, ["lxx/swete/Gen/15/18"]);
    const coverage = correspondence.flatMap(mapping => [...mapping.mt, ...mapping.lxx]);
    assert.deepEqual([...coverage].sort(), verses.map(verse => verse.id).sort());
    const greek = find(land.lxx[0]);
    assert.ok(greek.source_tokens.some(token => token.kind === "punctuation" &&
        token.surface.trim() === "§20"));
    const hivites = greek.layers.direct.tokens.find(token => token.surface === "Heuaious");
    assert.ok(highlight(greek, hivites.id).has("lxx/swete/Gen/15/18/src/49/1"));

    assert.match(find("mt/wlc/Gen/15/11").layers.direct.text, /drove them away/);
    assert.match(find("lxx/swete/Gen/15/11").layers.direct.text, /sat together with them/);
    const belief = find("lxx/swete/Gen/15/6");
    const counted = belief.layers.direct.tokens.find(token => token.surface === "counted");
    assert.ok(highlight(belief, counted.id).has("lxx/swete/Gen/15/6/src/7/1"));
}

if (verses.length >= 792) {
    const find = id => idIndex.get(id);
    const ages = correspondence.find(row => row.mapping_id === "gen-16-15");
    assert.deepEqual(ages.mt, ["mt/wlc/Gen/16/15", "mt/wlc/Gen/16/16"]);
    assert.deepEqual(ages.lxx, ["lxx/swete/Gen/16/15"]);
    const greek = find(ages.lxx[0]);
    const age = greek.layers.direct.tokens.find(token => token.surface === "86");
    assert.equal([...highlight(greek, age.id)].filter(id => id.includes("/src/")).length, 2);
    const mistreatment = find("lxx/swete/Gen/16/4");
    const supplied = mistreatment.layers.direct.tokens.find(token => token.surface === "standing");
    assert.deepEqual(highlight(mistreatment, supplied.id), new Set());
    assert.match(find("mt/wlc/Gen/16/12").layers.direct.text, /wild donkey/);
    assert.match(find("lxx/swete/Gen/16/12").layers.direct.text, /untamed man/);
}

if (verses.length >= 846) {
    const find = id => idIndex.get(id);
    const male = find("lxx/swete/Gen/17/10");
    const target = male.layers.direct.tokens.find(token => token.surface === "male");
    const sources = [...highlight(male, target.id)].filter(id => id.includes("/src/"));
    assert.deepEqual(sources.sort(), ["lxx/swete/Gen/17/10/src/26/1", "lxx/swete/Gen/17/10/src/27/1"]);
    assert.doesNotMatch(find("mt/wlc/Gen/17/14").layers.direct.text, /eighth day/);
    assert.match(find("lxx/swete/Gen/17/14").layers.direct.text, /eighth day/);
    assert.match(find("mt/wlc/Gen/17/16").layers.direct.text, /bless her/);
    assert.match(find("lxx/swete/Gen/17/16").layers.direct.text, /bless him/);
    const greek = find("lxx/swete/Gen/17/23");
    const took = greek.layers.direct.tokens.find(token => token.surface === "took");
    assert.deepEqual(highlight(greek, took.id), new Set());
}

if (verses.length >= 912) {
    const find = id => idIndex.get(id);
    const exchange = find("lxx/swete/Gen/18/28");
    const numbers = exchange.layers.direct.tokens.filter(token =>
        ["five", "forty-five"].includes(token.surface));
    assert.deepEqual(numbers.map(token => token.surface), ["five", "five", "forty-five"]);
    const expected = [[7], [11], [24, 25]];
    for (const [index, token] of numbers.entries()) {
        const links = highlight(exchange, token.id);
        assert.deepEqual([...links].filter(id => id.includes("/src/")).sort(),
            expected[index].map(slot => `lxx/swete/Gen/18/28/src/${slot}/1`));
        assert.equal(numbers.filter(other => links.has(other.id)).length, 1);
    }
    const question = find("lxx/swete/Gen/18/14");
    const supplied = question.layers.direct.tokens.filter(token =>
        ["anything", "Lord"].includes(token.surface));
    assert.equal(supplied.length, 2);
    for (const token of supplied) assert.deepEqual(highlight(question, token.id), new Set());
    assert.doesNotMatch(find("mt/wlc/Gen/18/16").layers.direct.text, /Gomorrah/);
    assert.match(find("lxx/swete/Gen/18/16").layers.direct.text, /Gomorrah/);
}

if (verses.length >= 988) {
    const find = id => idIndex.get(id);
    const wife = find("lxx/swete/Gen/19/26");
    const marker = wife.source_tokens.find(token => token.surface.trim() === "D");
    assert.equal(marker?.kind, "punctuation");
    assert.deepEqual(highlight(wife, marker.id), new Set([marker.id]));
    const mt = find("mt/wlc/Gen/19/28");
    const greek = find("lxx/swete/Gen/19/28");
    const smoke = mt.layers.direct.tokens.filter(token => token.surface === "smoke");
    assert.equal(smoke.length, 2);
    assert.ok(!highlight(mt, smoke[0].id).has(smoke[1].id));
    assert.match(greek.layers.direct.text, /flame.*vapor/);
    assert.doesNotMatch(greek.layers.direct.text, /smoke/);
    const destruction = find("lxx/swete/Gen/19/29/p1");
    const lords = destruction.layers.direct.tokens.filter(token => token.surface === "Lord");
    assert.equal(lords.length, 2);
    for (const [index, word] of lords.entries()) {
        const links = highlight(destruction, word.id);
        assert.deepEqual([...links].filter(id => id.includes("/src/")),
            [`lxx/swete/Gen/19/29/p1/src/${[6, 28][index]}/1`]);
        assert.ok(!links.has(lords[1 - index].id));
    }
    assert.deepEqual(correspondence.find(row => row.mapping_id === "gen-19-29").lxx,
        [destruction.id]);
}

if (verses.length >= 1024) {
    const find = id => idIndex.get(id);
    const fear = find("lxx/swete/Gen/20/2");
    const kill = fear.layers.direct.tokens.find(token => token.surface === "kill");
    const men = fear.layers.direct.tokens.find(token => token.surface === "men");
    assert.deepEqual(highlight(fear, kill.id), new Set());
    assert.ok(highlight(fear, men.id).has("lxx/swete/Gen/20/2/src/24/1"));
    assert.ok(!highlight(fear, men.id).has(kill.id));
    assert.doesNotMatch(find("mt/wlc/Gen/20/2").layers.direct.text, /afraid/);

    const gifts = find("lxx/swete/Gen/20/14");
    const female = gifts.layers.direct.tokens.find(token => token.surface === "female");
    const parts = [...highlight(gifts, female.id)].filter(id => id.includes("/src/"));
    assert.deepEqual(parts.sort(), [11, 12].map(slot => `lxx/swete/Gen/20/14/src/${slot}/1`));
    assert.doesNotMatch(find("mt/wlc/Gen/20/14").layers.direct.text, /didrachms/);
    assert.match(gifts.layers.direct.text, /didrachms/);
}

if (verses.length >= 1092) {
    const find = id => idIndex.get(id);
    const mt = find("mt/wlc/Gen/21/16");
    const greek = find("lxx/swete/Gen/21/16");
    assert.match(mt.layers.direct.text, /lifted her voice and wept/);
    assert.match(greek.layers.direct.text, /the child cried out and wept/);
    const child = greek.layers.direct.tokens.filter(token => token.surface === "child");
    assert.equal(child.length, 2);
    assert.ok(!highlight(greek, child[0].id).has(child[1].id));
    assert.ok(highlight(greek, child[1].id).has("lxx/swete/Gen/21/16/src/28/1"));

    const meeting = find("lxx/swete/Gen/21/22");
    for (const word of ["Abimelech", "went"]) {
        const token = meeting.layers.direct.tokens.find(token => token.surface === word);
        assert.deepEqual(highlight(meeting, token.id), new Set());
    }
    const attendant = meeting.layers.direct.tokens.find(token => token.surface === "Ochozath");
    assert.ok(highlight(meeting, attendant.id).has("lxx/swete/Gen/21/22/src/8/1"));

    for (const [id, word] of [["mt/wlc/Gen/21/33", "tamarisk"], ["lxx/swete/Gen/21/33", "field"]]) {
        const verse = find(id);
        const token = verse.layers.direct.tokens.find(token => token.surface === word);
        assert.equal([...highlight(verse, token.id)].filter(target => target.includes("/src/")).length, 1);
    }
}

if (verses.length >= 1140) {
    const find = id => idIndex.get(id);
    const travel = find("lxx/swete/Gen/22/3");
    const third = travel.layers.direct.tokens.find(token => token.surface === "third");
    assert.ok(highlight(travel, third.id).has("lxx/swete/Gen/22/3/src/40/1"));
    assert.doesNotMatch(find("mt/wlc/Gen/22/3").layers.direct.text, /third day/);
    assert.match(find("mt/wlc/Gen/22/4").layers.direct.text, /third day/);

    const call = find("lxx/swete/Gen/22/11");
    const names = call.layers.direct.tokens.filter(token => token.surface === "Abraham");
    assert.equal(names.length, 2);
    for (const [index, token] of names.entries()) {
        const targets = highlight(call, token.id);
        assert.deepEqual([...targets].filter(id => id.includes("/src/")),
            [`lxx/swete/Gen/22/11/src/${12 + index}/1`]);
        assert.ok(!targets.has(names[1 - index].id));
    }

    const oath = find("lxx/swete/Gen/22/17");
    const sand = oath.layers.direct.tokens.find(token => token.surface === "sand");
    const cities = oath.layers.direct.tokens.find(token => token.surface === "cities");
    assert.deepEqual(highlight(oath, sand.id), new Set());
    assert.ok(highlight(oath, cities.id).has("lxx/swete/Gen/22/17/src/33/1"));
    assert.match(find("mt/wlc/Gen/22/17").layers.direct.text, /gate of its enemies/);
}

if (verses.length >= 1180) {
    const find = id => idIndex.get(id);
    const age = find("mt/wlc/Gen/23/1");
    const number = age.layers.direct.tokens.find(token => token.surface === "127");
    const years = age.layers.direct.tokens.filter(token => token.surface === "years");
    assert.equal(years.length, 2);
    const links = highlight(age, number.id);
    assert.equal([...links].filter(id => id.includes("/src/")).length, 3);
    for (const token of years) assert.ok(!links.has(token.id));

    const he = find("mt/wlc/Gen/23/16");
    const gr = find("lxx/swete/Gen/23/16");
    assert.match(he.layers.direct.text, /400 shekels/);
    assert.match(gr.layers.direct.text, /400 didrachms/);
    const transfer = find("lxx/swete/Gen/23/20");
    const by = transfer.layers.direct.tokens.find(token => token.surface === "by");
    assert.deepEqual([...highlight(transfer, by.id)].filter(id => id.includes("/src/")).sort(),
        [16, 17].map(slot => `lxx/swete/Gen/23/20/src/${slot}/1`));
}

if (verses.length >= 1314) {
    const find = id => idIndex.get(id);
    const ring = find("mt/wlc/Gen/24/22");
    const mass = ring.layers.direct.tokens.find(token => token.surface === "beka");
    const unit = ring.layers.direct.tokens.find(token => token.surface === "shekels");
    assert.ok([...highlight(ring, mass.id)].some(id => id.includes("/src/")));
    assert.deepEqual(highlight(ring, unit.id), new Set());
    const ear = find("lxx/swete/Gen/24/22");
    assert.match(ear.layers.direct.text, /earrings, each a drachma/);
    assert.match(find("mt/wlc/Gen/24/59").layers.direct.text, /her nurse/);
    assert.match(find("lxx/swete/Gen/24/59").layers.direct.text, /her possessions/);
    const house = find("lxx/swete/Gen/24/67");
    assert.match(house.layers.direct.text, /mother’s house/);
    assert.match(find("mt/wlc/Gen/24/67").layers.direct.text, /tent of Sarah/);
}

if (verses.length >= 1382) {
    const find = id => idIndex.get(id);
    const oracle = find("mt/wlc/Gen/25/23");
    const [reading] = oracle.readings;
    assert.equal(reading.ketiv.upstream_id, "01ptA");
    assert.equal(reading.qere.upstream_id, "01eWf");
    const nations = oracle.layers.direct.tokens.find(token => token.surface === "nations");
    assert.ok(highlight(oracle, nations.id).has("mt/wlc/Gen/25/23/src/01ptA/1"));

    const burial = find("lxx/swete/Gen/25/9");
    const buried = burial.layers.direct.tokens.find(token => token.surface === "buried");
    assert.deepEqual(highlight(burial, buried.id), new Set());

    const bargain = find("lxx/swete/Gen/25/31");
    const joined = bargain.source_tokens.find(token => token.surface === "Ἰακὼβτῷ");
    assert.deepEqual(joined.components.map(component => component.surface), ["Ἰακὼβ", "τῷ"]);
    assert.match(bargain.layers.transliteration.text, /\bIakōb tōi\b/);
    assert.match(bargain.layers.literal.text, /Jacob to the Esau/);
    const jacob = bargain.layers.direct.tokens.find(token => token.surface === "Jacob");
    const toEsau = bargain.layers.direct.tokens.find(token => token.surface === "to");
    for (const [index, target] of [jacob, toEsau].entries()) {
        assert.deepEqual([...highlight(bargain, target.id)].filter(id => id.includes("/src/")),
            [joined.components[index].id]);
    }

    const meal = find("lxx/swete/Gen/25/34");
    const birthright = meal.layers.direct.tokens.find(token => token.surface === "birthright");
    assert.deepEqual([...highlight(meal, birthright.id)].filter(id => id.includes("/src/")).sort(),
        [21, 22].map(slot => `lxx/swete/Gen/25/34/src/${slot}/1`));
    const literalBirthright = meal.layers.literal.tokens.find(token => token.surface === "birthright");
    assert.deepEqual([...highlight(meal, literalBirthright.id)].filter(id => id.includes("/src/")).sort(),
        [21, 22].map(slot => `lxx/swete/Gen/25/34/src/${slot}/1`));
}

if (verses.length >= 1452) {
    const find = id => idIndex.get(id);
    const mt = find("mt/wlc/Gen/26/32");
    const gr = find("lxx/swete/Gen/26/32");
    assert.match(mt.layers.direct.text, /We have found water/);
    assert.match(gr.layers.direct.text, /We did not find water/);
    const not = gr.layers.direct.tokens.find(token => token.surface === "not");
    assert.ok(highlight(gr, not.id).has("lxx/swete/Gen/26/32/src/21/1"));
    const question = find("lxx/swete/Gen/26/20");
    const water = question.layers.direct.tokens.find(token => token.surface === "water");
    assert.deepEqual(highlight(question, water.id), new Set());
    const barley = find("lxx/swete/Gen/26/12");
    const grain = barley.layers.direct.tokens.find(token => token.surface === "barley");
    assert.ok(highlight(barley, grain.id).has("lxx/swete/Gen/26/12/src/15/1"));
}

if (verses.length >= 1544) {
    const find = id => idIndex.get(id);
    const touch = find("lxx/swete/Gen/27/22");
    const hands = touch.layers.direct.tokens.filter(token => token.surface === "hands");
    assert.equal(hands.length, 2);
    for (const [index, token] of hands.entries()) {
        const hits = highlight(touch, token.id);
        assert.deepEqual([...hits].filter(id => id.includes("/src/")),
            [`lxx/swete/Gen/27/22/src/${20 + index}/1`]);
        assert.ok(!hits.has(hands[1 - index].id));
    }

    const blessing = find("mt/wlc/Gen/27/29");
    assert.match(blessing.layers.direct.text, /sons of your mother/);
    assert.equal(blessing.readings[0].qere.upstream_id, "01DTM");
    assert.match(find("lxx/swete/Gen/27/29").layers.direct.text, /father's sons/);
    const fragment = find("lxx/swete/Gen/27/46");
    const heading = fragment.source_tokens.at(-1);
    assert.equal(heading.surface.trim(), "XXVIII");
    assert.equal(heading.kind, "punctuation");
    assert.deepEqual(highlight(fragment, heading.id), new Set([heading.id]));
    const implied = fragment.layers.direct.tokens.find(token => token.surface === "because");
    assert.deepEqual(highlight(fragment, implied.id), new Set());
}

if (verses.length >= 1588) {
    const find = id => idIndex.get(id);
    const opening = find("lxx/swete/Gen/28/1");
    const heading = opening.source_tokens[0];
    assert.equal(heading.surface, "XXVIII");
    assert.equal(heading.kind, "punctuation");
    assert.match(opening.source_text, /^XXVIIIτὸν/);
    const called = opening.layers.direct.tokens.find(token => token.surface === "called");
    assert.deepEqual(highlight(opening, called.id), new Set());

    const blessing = find("lxx/swete/Gen/28/3");
    const bless = blessing.layers.direct.tokens.find(token => token.surface === "bless");
    assert.deepEqual([...highlight(blessing, bless.id)].filter(id => id.includes("/src/")).sort(),
        [5, 6].map(slot => `lxx/swete/Gen/28/3/src/${slot}/1`));

    const directions = find("lxx/swete/Gen/28/14");
    const sea = directions.layers.direct.tokens.filter(token => token.surface === "sea");
    assert.equal(sea.length, 2);
    for (const [index, token] of sea.entries()) {
        const other = sea[1 - index];
        const hits = highlight(directions, token.id);
        assert.deepEqual([...hits].filter(id => id.includes("/src/")),
            [`lxx/swete/Gen/28/14/src/${index === 0 ? 10 : 14}/1`]);
        assert.ok(!hits.has(other.id));
    }
    assert.match(find("mt/wlc/Gen/28/14").layers.direct.text, /dust of the earth/);
    const awakening = find("lxx/swete/Gen/28/16");
    const awoke = awakening.layers.direct.tokens.find(token => token.surface === "awoke");
    assert.deepEqual(highlight(awakening, awoke.id), new Set());
}

if (verses.length >= 1658) {
    const find = id => idIndex.get(id);
    const lxx = find("lxx/swete/Gen/29/5");
    const knows = lxx.layers.direct.tokens.filter(token => token.surface === "know");
    assert.equal(knows.length, 2);
    assert.deepEqual(highlight(lxx, knows[0].id), new Set());
    assert.ok(highlight(lxx, knows[1].id).has("lxx/swete/Gen/29/5/src/11/1"));

    const mt = find("mt/wlc/Gen/29/8");
    assert.match(mt.layers.direct.text, /the flocks are gathered/);
    assert.match(find("lxx/swete/Gen/29/8").layers.direct.text, /the shepherds gather/);

    const handover = find("lxx/swete/Gen/29/24");
    const servants = handover.layers.literal.tokens.filter(token => token.surface === "servant");
    assert.equal(servants.length, 2);
    const first = highlight(handover, servants[0].id);
    assert.deepEqual([...first].filter(id => id.includes("/src/")).sort(),
        [10, 11].map(slot => `lxx/swete/Gen/29/24/src/${slot}/1`));
    assert.ok(!first.has(servants[1].id));
}

if (verses.length >= 1744) {
    const find = id => idIndex.get(id);
    const command = find("lxx/swete/Gen/30/3");
    const her = command.layers.direct.tokens.find(token => token.surface === "her");
    assert.deepEqual(highlight(command, her.id), new Set());

    const flocks = find("lxx/swete/Gen/30/32");
    assert.match(flocks.layers.direct.text, /Let your sheep pass by/);
    assert.match(find("mt/wlc/Gen/30/32").layers.direct.text, /I will pass through/);

    const household = find("lxx/swete/Gen/30/43");
    const cattle = household.layers.direct.tokens.find(token => token.surface === "cattle");
    assert.ok(highlight(household, cattle.id).has("lxx/swete/Gen/30/43/src/13/1"));
    const female = household.layers.literal.tokens.find(token => token.surface === "female");
    assert.deepEqual([...highlight(household, female.id)].filter(id => id.includes("/src/")).sort(),
        [17, 18].map(slot => `lxx/swete/Gen/30/43/src/${slot}/1`));
}

if (verses.length >= 1851) {
    const find = id => idIndex.get(id);
    const names = find("mt/wlc/Gen/31/47");
    const aramaic = names.source_tokens.filter(token => token.language === "arc");
    assert.equal(aramaic.length, 2);
    const jegar = names.layers.direct.tokens.find(token => token.surface === "Jegar");
    assert.deepEqual([...highlight(names, jegar.id)].filter(id => id.includes("/src/")).sort(),
        aramaic.flatMap(token => token.components.map(part => part.id)).sort());
    assert.match(find("lxx/swete/Gen/31/47").layers.direct.text, /Heap of witness/);

    const pact = correspondence.find(mapping => mapping.mapping_id === "gen-31-51");
    assert.deepEqual(pact.mt, ["mt/wlc/Gen/31/51", "mt/wlc/Gen/31/52"]);
    assert.deepEqual(pact.lxx, ["lxx/swete/Gen/31/52"]);
    assert.equal(pact.relation, "partial");
}

if (verses.length >= 1917) {
    const departure = correspondence.find(mapping => mapping.mapping_id === "gen-32-1");
    assert.deepEqual(departure.mt, ["mt/wlc/Gen/32/1"]);
    assert.deepEqual(departure.lxx, ["lxx/swete/Gen/31/55"]);
    assert.equal(departure.relation, "partial");

    const find = id => idIndex.get(id);
    const camp = find("lxx/swete/Gen/32/1");
    assert.match(camp.source_text, /^XXXIIεἰς/);
    assert.equal(camp.source_tokens[0].kind, "punctuation");
    const ford = find("lxx/swete/Gen/32/22");
    const servants = ford.layers.direct.tokens.find(token => token.surface === "servants");
    assert.deepEqual(highlight(ford, servants.id), new Set());
    assert.match(find("mt/wlc/Gen/32/25").layers.direct.text, /wrestled/);
    assert.doesNotMatch(find("lxx/swete/Gen/32/24").layers.direct.text, /wrestled/);
}

if (verses.length >= 1957) {
    const find = id => idIndex.get(id);
    const embrace = find("lxx/swete/Gen/33/4");
    const went = embrace.layers.direct.tokens.find(token => token.surface === "went");
    assert.deepEqual(highlight(embrace, went.id), new Set());
    const purchase = find("lxx/swete/Gen/33/19");
    const lambs = purchase.layers.direct.tokens.find(token => token.surface === "lambs");
    assert.ok(highlight(purchase, lambs.id).has("lxx/swete/Gen/33/19/src/18/1"));
    assert.match(find("mt/wlc/Gen/33/19").layers.direct.text, /qesitahs/);
    assert.match(find("lxx/swete/Gen/33/20").layers.direct.text, /called upon/);
    assert.match(find("mt/wlc/Gen/33/20").layers.direct.text, /El, the God of Israel/);
}

if (verses.length >= 2019) {
    const find = id => idIndex.get(id);
    const mt = find("mt/wlc/Gen/34/25");
    const lxx = find("lxx/swete/Gen/34/25");
    const male = verse => verse.layers.direct.tokens.find(token => token.surface === "male");
    assert.ok([...highlight(mt, male(mt).id)].some(id => id.includes("/src/")));
    assert.deepEqual(highlight(lxx, male(lxx).id), new Set());
    const every = lxx.layers.direct.tokens.find(token => token.surface === "every");
    assert.ok(highlight(lxx, every.id).has("lxx/swete/Gen/34/25/src/35/1"));
    assert.match(find("mt/wlc/Gen/34/27").layers.direct.text, /the slain/);
    assert.match(find("lxx/swete/Gen/34/27").layers.direct.text, /the wounded/);
    assert.match(find("mt/wlc/Gen/34/31").layers.direct.text, /Should he treat/);
    assert.match(find("lxx/swete/Gen/34/31").layers.direct.text, /should they treat/);
}

if (verses.length >= 2077) {
    const mapping = correspondence.find(item => item.mapping_id === "gen-35-21");
    assert.equal(mapping.relation, "partial");
    assert.deepEqual(mapping.mt, [21, 22].map(n => `mt/wlc/Gen/35/${n}`));
    assert.deepEqual(mapping.lxx, [21, 22].map(n => `lxx/swete/Gen/35/${n}`));
    const naming = idIndex.get("lxx/swete/Gen/35/15");
    for (const word of ["God", "Bethel"]) {
        const token = naming.layers.direct.tokens.find(item => item.surface === word);
        assert.deepEqual(highlight(naming, token.id), new Set());
    }
    const death = idIndex.get("lxx/swete/Gen/35/29");
    const joined = death.source_tokens.find(token => token.surface === "προσεπρὸς");
    assert.deepEqual(joined.components.map(part => part.surface), ["προσε", "πρὸς"]);
    const to = death.layers.direct.tokens.find(token => token.surface === "to");
    assert.ok(highlight(death, to.id).has(joined.components[1].id));
    assert.ok(!highlight(death, to.id).has(joined.components[0].id));
}

if (verses.length >= 2162) {
    const find = id => idIndex.get(id);
    const migration = correspondence.find(item => item.mapping_id === "gen-36-6");
    assert.deepEqual(migration.mt, [6, 7].map(n => `mt/wlc/Gen/36/${n}`));
    assert.deepEqual(migration.lxx, [6, 7].map(n => `lxx/swete/Gen/36/${n}`));
    const ending = correspondence.find(item => item.mapping_id === "gen-36-42");
    assert.deepEqual(ending.mt, [42, 43].map(n => `mt/wlc/Gen/36/${n}`));
    assert.deepEqual(ending.lxx, ["lxx/swete/Gen/36/42"]);
    assert.equal(ending.relation, "partial");

    const wives = find("lxx/swete/Gen/36/2");
    const daughters = wives.layers.direct.tokens.filter(token => token.surface === "daughter");
    assert.equal(daughters.length, 2);
    assert.deepEqual([...highlight(wives, daughters[0].id)].filter(id => id.includes("/src/")).sort(),
        [13, 14].map(slot => `lxx/swete/Gen/36/2/src/${slot}/1`));
    assert.ok(!highlight(wives, daughters[0].id).has(daughters[1].id));

    assert.equal(find("mt/wlc/Gen/36/5").readings.length, 1);
    assert.match(find("mt/wlc/Gen/36/31").layers.direct.text, /sons of Israel/);
    assert.match(find("lxx/swete/Gen/36/31").layers.direct.text, /in Jerusalem/);
}

if (verses.length >= 2233) {
    const find = id => idIndex.get(id);
    const price = find("lxx/swete/Gen/37/28");
    const gold = price.layers.direct.tokens.find(token => token.surface === "gold");
    assert.ok(highlight(price, gold.id).has("lxx/swete/Gen/37/28/src/25/1"));
    const pieces = price.layers.direct.tokens.find(token => token.surface === "pieces");
    assert.deepEqual(highlight(price, pieces.id), new Set());
    assert.match(find("mt/wlc/Gen/37/28").layers.direct.text, /pieces of silver/);
    const sale = correspondence.find(item => item.mapping_id === "gen-37-35");
    assert.deepEqual(sale.mt, [35, 36].map(n => `mt/wlc/Gen/37/${n}`));
    assert.deepEqual(sale.lxx, ["lxx/swete/Gen/37/35"]);
    assert.equal(sale.relation, "partial");
}

if (verses.length >= 2293) {
    const find = id => idIndex.get(id);
    const shearing = find("lxx/swete/Gen/38/12");
    const joined = shearing.source_tokens.find(token => token.surface === "κείρονταςτὰ");
    assert.deepEqual(joined.components.map(part => part.surface), ["κείροντας", "τὰ"]);
    const direct = shearing.layers.direct.tokens.find(token => token.surface === "shearing");
    assert.ok(highlight(shearing, direct.id).has(joined.components[0].id));
    assert.ok(!highlight(shearing, direct.id).has(joined.components[1].id));
    assert.match(find("mt/wlc/Gen/38/12").layers.direct.text, /his friend/);
    assert.match(shearing.layers.direct.text, /his shepherd/);
}

if (verses.length >= 2339) {
    const find = id => idIndex.get(id);
    const opening = find("lxx/swete/Gen/39/1");
    const joined = opening.source_tokens.find(token => token.surface === "τῶν,οἳ");
    assert.deepEqual(joined.components.map(part => part.surface), ["τῶν,", "οἳ"]);
    const who = opening.layers.direct.tokens.find(token => token.surface === "who");
    assert.ok(highlight(opening, who.id).has(joined.components[1].id));
    assert.ok(!highlight(opening, who.id).has(joined.components[0].id));
    const cry = find("lxx/swete/Gen/39/15");
    const voice = cry.layers.direct.tokens.find(token => token.surface === "voice");
    assert.deepEqual(highlight(cry, voice.id), new Set());
    assert.equal(find("mt/wlc/Gen/39/20").readings.length, 1);
}

if (verses.length >= 2385) {
    const find = id => idIndex.get(id);
    assert.match(find("mt/wlc/Gen/40/13").layers.direct.text, /lift up your head/);
    assert.match(find("lxx/swete/Gen/40/13").layers.direct.text, /remember your office/);
    const interpretation = find("lxx/swete/Gen/40/12");
    const days = interpretation.layers.direct.tokens.find(token => token.surface === "days");
    assert.deepEqual(highlight(interpretation, days.id), new Set());
    const forgotten = find("lxx/swete/Gen/40/23");
    const forgot = forgotten.layers.direct.tokens.find(token => token.surface === "forgot");
    assert.deepEqual(highlight(forgotten, forgot.id), new Set());
}

if (verses.length >= 2499) {
    const find = id => idIndex.get(id);
    const famine = find("lxx/swete/Gen/41/54");
    const no = famine.layers.direct.tokens.find(token => token.surface === "no");
    assert.ok(highlight(famine, no.id).has("lxx/swete/Gen/41/54/src/23/1"));
    assert.match(find("mt/wlc/Gen/41/54").layers.direct.text, /there was bread/);
    const name = find("lxx/swete/Gen/41/45");
    const called = name.layers.direct.tokens.find(token => token.surface === "called");
    assert.deepEqual(highlight(name, called.id), new Set());
    const wind = find("lxx/swete/Gen/41/6");
    const joined = wind.source_tokens.find(token => token.surface === "καὶἀνεμόΦοροι");
    assert.deepEqual(joined.components.map(part => part.surface), ["καὶ", "ἀνεμόΦοροι"]);
    const windblown = wind.layers.direct.tokens.find(token => token.surface === "windblown");
    assert.ok(!highlight(wind, windblown.id).has(joined.components[0].id));
}

if (verses.length >= 2575) {
    const find = id => idIndex.get(id);
    const brothers = find("lxx/swete/Gen/42/1");
    const sons = brothers.layers.direct.tokens.find(token => token.surface === "sons");
    assert.deepEqual(highlight(brothers, sons.id), new Set());
    const speech = find("lxx/swete/Gen/42/36");
    const joined = speech.source_tokens.find(token => token.surface === "λήμἐπ");
    assert.deepEqual(joined.components.map(part => part.surface), ["λήμ", "ἐπ"]);
    const upon = speech.layers.direct.tokens.find(token => token.surface === "upon");
    assert.ok(highlight(speech, upon.id).has(joined.components[1].id));
    assert.ok(!highlight(speech, upon.id).has(joined.components[0].id));
    assert.match(find("mt/wlc/Gen/42/38").layers.direct.text, /harm befalls him/);
    assert.match(find("lxx/swete/Gen/42/38").layers.direct.text, /he falls ill/);
}

if (verses.length >= 2766) {
    const reply = correspondence.find(item => item.mapping_id === "gen-45-27");
    assert.deepEqual(reply.mt, ["mt/wlc/Gen/45/27", "mt/wlc/Gen/45/28"]);
    assert.deepEqual(reply.lxx, ["lxx/swete/Gen/45/27"]);
    const speech = verses.find(verse => verse.id === reply.lxx[0]);
    const wagons = speech.layers.direct.tokens.find(token => token.surface === "wagons");
    assert.deepEqual(highlight(speech, wagons.id), new Set());
    assert.match(speech.layers.direct.text, /Israel said/);
}

if (verses.length >= 2834) {
    const find = id => idIndex.get(id);
    const names = find("lxx/swete/Gen/46/24");
    const naphtali = names.layers.direct.tokens.find(token => token.surface === "Naphtali");
    assert.deepEqual(highlight(names, naphtali.id), new Set());
    const hebrew = find("mt/wlc/Gen/46/27");
    const greek = find("lxx/swete/Gen/46/27");
    assert.match(hebrew.layers.direct.text, /numbered seventy\./);
    assert.match(greek.layers.direct.text, /numbered seventy-five\./);
    const nine = greek.layers.direct.tokens.find(token => token.surface === "nine");
    const count = greek.source_tokens.find(token => token.surface === "ἐννέα");
    const all = greek.source_tokens.find(token => token.surface === "ἑβδομήκοντα");
    assert.ok(highlight(greek, nine.id).has(count.components[0].id));
    assert.ok(!highlight(greek, nine.id).has(all.components[0].id));
}

if (verses.length >= 2896) {
    const find = id => idIndex.get(id);
    for (const number of [5, 6]) {
        const pair = correspondence.find(item => item.mapping_id === `gen-47-${number}`);
        assert.equal(pair.relation, "partial");
    }
    const flock = find("lxx/swete/Gen/47/17");
    assert.match(flock.source_text, /\bF\b/);
    assert.doesNotMatch(flock.layers.transliteration.text, /\bF\b/);
    const oath = find("lxx/swete/Gen/47/31");
    const staff = oath.layers.direct.tokens.find(token => token.surface === "staff");
    const rod = oath.source_tokens.find(token => token.surface === "ῥάβδου");
    assert.ok(highlight(oath, staff.id).has(rod.components[0].id));
    assert.match(find("mt/wlc/Gen/47/31").layers.direct.text, /head of the bed/);
}

if (verses.length >= 2940) {
    const blessing = idIndex.get("lxx/swete/Gen/48/20");
    for (const name of ["Ephraim", "Manasseh"]) {
        const occurrences = blessing.layers.direct.tokens.filter(token => token.surface === name);
        assert.equal(occurrences.length, 2);
        const suppliedIndex = name === "Ephraim" ? 0 : 1;
        assert.deepEqual(highlight(blessing, occurrences[suppliedIndex].id), new Set());
        assert.ok(highlight(blessing, occurrences[1 - suppliedIndex].id).size > 0);
    }
}

if (verses.length >= 3006) {
    const verse = idIndex.get("lxx/swete/Gen/49/4");
    const english = verse.layers.direct.tokens.filter(token => token.surface === "defiled");
    const greek = verse.source_tokens.filter(token => token.surface === "ἐμίανας");
    assert.equal(english.length, 2);
    assert.equal(greek.length, 2);
    for (const index of [0, 1]) {
        const linked = highlight(verse, english[index].id);
        assert.ok(linked.has(greek[index].components[0].id));
        assert.ok(!linked.has(greek[1 - index].components[0].id));
    }
}

if (verses.length >= 3058) {
    const find = id => idIndex.get(id);
    const reply = find("mt/wlc/Gen/50/20");
    const intentions = reply.layers.direct.tokens.filter(token => token.surface === "intended");
    const brothers = "mt/wlc/Gen/50/20/src/01Jmh/1";
    const god = "mt/wlc/Gen/50/20/src/01pWf/1";
    assert.equal(intentions.length, 2);
    assert.ok(highlight(reply, intentions[0].id).has(brothers));
    assert.ok(!highlight(reply, intentions[0].id).has(god));
    assert.ok(highlight(reply, intentions[1].id).has(god));
    assert.ok(!highlight(reply, intentions[1].id).has(brothers));
    assert.match(find("mt/wlc/Gen/50/19").layers.direct.text, /am I in the place of God\?/);
    assert.match(find("lxx/swete/Gen/50/19").layers.direct.text, /I belong to God/);
    const opening = find("lxx/swete/Gen/50/1");
    assert.match(opening.source_text, /\bL\b/);
    assert.doesNotMatch(opening.layers.transliteration.text, /\bL\b/);
}

const exodusOpening = idIndex.get("mt/wlc/Exod/1/1");
if (exodusOpening) {
    const pair = correspondence.find(item => item.mapping_id === "exod-1-1");
    assert.deepEqual(pair.lxx, ["lxx/swete/Exod/1/1"]);
    const census = idIndex.get("lxx/swete/Exod/1/5");
    assert.match(census.layers.direct.text, /seventy-five/);
    const hebrew = idIndex.get("mt/wlc/Exod/1/5");
    assert.match(hebrew.layers.direct.text, /seventy\./);
    const departure = idIndex.get("lxx/swete/Exod/1/10");
    const land = departure.layers.direct.tokens.find(token => token.surface === "land");
    assert.deepEqual(highlight(departure, land.id), new Set());
}

const divineName = idIndex.get("mt/wlc/Exod/3/14");
if (divineName) {
    const repeated = divineName.layers.direct.tokens.filter(token => token.surface.toLowerCase() === "am");
    const sources = ["02dQK", "02XwG", "02Gxe"].map(id => `mt/wlc/Exod/3/14/src/${id}/1`);
    assert.equal(repeated.length, sources.length);
    for (const [index, token] of repeated.entries()) {
        assert.deepEqual(sources.filter(id => highlight(divineName, token.id).has(id)), [sources[index]]);
    }
    const greek = idIndex.get("lxx/swete/Exod/3/14");
    assert.match(greek.layers.direct.text, /I am the One who is/);
}

const signsToRecount = idIndex.get("lxx/swete/Exod/10/2");
if (signsToRecount) {
    const joined = signsToRecount.source_tokens.find(token => token.surface === "ὅσαἑ");
    const continuation = signsToRecount.source_tokens.find(token => token.surface === "μπἑπαιχα");
    assert.deepEqual(joined.components.map(part => part.surface), ["ὅσα", "ἑ"]);
    const how = signsToRecount.layers.direct.tokens.find(token => token.surface === "how");
    const sport = signsToRecount.layers.direct.tokens.find(token => token.surface === "sport");
    assert.ok(highlight(signsToRecount, how.id).has(joined.components[0].id));
    assert.ok(!highlight(signsToRecount, how.id).has(joined.components[1].id));
    assert.ok(highlight(signsToRecount, sport.id).has(joined.components[1].id));
    assert.ok(highlight(signsToRecount, sport.id).has(continuation.components[0].id));
    assert.ok(!highlight(signsToRecount, sport.id).has(joined.components[0].id));
}

const exodusResidence = idIndex.get("lxx/swete/Exod/12/40");
if (exodusResidence) {
    const hebrew = idIndex.get("mt/wlc/Exod/12/40");
    assert.match(hebrew.layers.direct.text, /four hundred and thirty years/);
    assert.doesNotMatch(hebrew.layers.direct.text, /Canaan/);
    assert.match(exodusResidence.layers.direct.text, /four hundred and thirty-five years/);
    const canaan = exodusResidence.layers.direct.tokens.find(token => token.surface === "Canaan");
    const egyptSource = exodusResidence.source_tokens.find(token => token.surface === "Αἰγύπτῳ");
    const canaanSource = exodusResidence.source_tokens.find(token => token.surface === "Χανάαν");
    assert.ok(highlight(exodusResidence, canaan.id).has(canaanSource.components[0].id));
    assert.ok(!highlight(exodusResidence, canaan.id).has(egyptSource.components[0].id));
}

const exodusSixDays = idIndex.get("lxx/swete/Exod/13/6");
if (exodusSixDays) {
    const hebrew = idIndex.get("mt/wlc/Exod/13/6");
    const following = idIndex.get("lxx/swete/Exod/13/7");
    assert.match(hebrew.layers.direct.text, /seven days/);
    assert.match(exodusSixDays.layers.direct.text, /six days/);
    assert.match(following.layers.direct.text, /seven days/);
    const six = exodusSixDays.layers.direct.tokens.find(token => token.surface === "six");
    const sixthSource = exodusSixDays.source_tokens.find(token => token.surface === "ἓξ");
    const seventhSource = exodusSixDays.source_tokens.find(token => token.surface === "ἑβδόμη");
    assert.ok(highlight(exodusSixDays, six.id).has(sixthSource.components[0].id));
    assert.ok(!highlight(exodusSixDays, six.id).has(seventhSource.components[0].id));
}

const seaRetelling = idIndex.get("lxx/swete/Exod/15/19");
if (seaRetelling) {
    assert.match(seaRetelling.source_text, /^Ὅτι εἰσῆλθεν ἵππος Φαραὼ/);
    assert.match(seaRetelling.source_text, /καὶ ἐπήγαγεν/);
    const horse = seaRetelling.layers.direct.tokens.find(token => token.surface === "horse");
    const sourceHorse = seaRetelling.source_tokens.find(token => token.surface === "ἵππος");
    const firstSea = seaRetelling.source_tokens.find(token => token.surface === "θάλασσαν");
    assert.ok(highlight(seaRetelling, horse.id).has(sourceHorse.components[0].id));
    assert.ok(!highlight(seaRetelling, horse.id).has(firstSea.components[0].id));
}

const handBattle = idIndex.get("lxx/swete/Exod/17/12");
if (handBattle) {
    const passage = correspondence.find(row => row.mapping_id === "exod-17-12");
    assert.deepEqual(passage.mt, [12, 13, 14, 15, 16].map(number => `mt/wlc/Exod/17/${number}`));
    assert.deepEqual(passage.lxx, [handBattle.id]);
    const joshua = handBattle.layers.direct.tokens.find(token => token.surface === "Joshua");
    const first = handBattle.source_tokens.find(token => token.surface === "Ἰησοῦς");
    const second = handBattle.source_tokens.find(token => token.surface === "Ἰησοῖ");
    assert.ok(highlight(handBattle, joshua.id).has(first.components[0].id));
    assert.ok(!highlight(handBattle, joshua.id).has(second.components[0].id));
}

const jethroAdvice = correspondence.find(row => row.mapping_id === "exod-18-17");
if (jethroAdvice) {
    assert.deepEqual(jethroAdvice.mt, ["mt/wlc/Exod/18/17", "mt/wlc/Exod/18/18"]);
    assert.deepEqual(jethroAdvice.lxx, ["lxx/swete/Exod/18/17", "lxx/swete/Exod/18/18"]);
}

const sinaiBoundary = idIndex.get("lxx/swete/Exod/19/25");
if (sinaiBoundary) {
    assert.match(sinaiBoundary.source_text, / XX$/);
    const heading = sinaiBoundary.source_tokens.find(token => token.surface.trim() === "XX");
    assert.deepEqual(heading.components, []);
    assert.ok(!sinaiBoundary.layers.transliteration.tokens.some(token => token.surface === "XX"));
}

const commandmentsHeading = idIndex.get("lxx/swete/Exod/20/1");
if (commandmentsHeading) {
    assert.equal(commandmentsHeading.source_text.trim(), "XX");
    assert.ok(commandmentsHeading.source_tokens.every(token => !token.components.length));
    for (const layer of ["transliteration", "literal", "direct"]) {
        assert.deepEqual(commandmentsHeading.layers[layer].tokens, []);
    }
    assert.equal(correspondence.find(row => row.mapping_id === "exod-20-1").relation, "unmatched");
}

const commandmentsOrder = correspondence.find(row => row.mapping_id === "exod-20-13");
if (commandmentsOrder) {
    assert.deepEqual(commandmentsOrder.mt, [13, 14, 15].map(number => `mt/wlc/Exod/20/${number}`));
    assert.deepEqual(commandmentsOrder.lxx, [13, 14, 15].map(number => `lxx/swete/Exod/20/${number}`));
    const swete = commandmentsOrder.lxx.map(id => idIndex.get(id));
    assert.match(swete[1].layers.direct.text, /not steal/);
    assert.match(swete[2].layers.direct.text, /not murder/);
    const joined = idIndex.get("lxx/swete/Exod/20/22");
    const word = joined.source_tokens.find(token => token.surface === "οὐρανοῦλελάληκα");
    const heaven = joined.layers.direct.tokens.find(token => token.surface === "heaven");
    assert.ok(highlight(joined, heaven.id).has(word.components[0].id));
    assert.ok(!highlight(joined, heaven.id).has(word.components[1].id));
}

const slaveBetrothal = idIndex.get("lxx/swete/Exod/21/8");
if (slaveBetrothal) {
    const word = slaveBetrothal.source_tokens.find(token => token.surface === "αὐτῆςἣναὐτῷ");
    assert.deepEqual(word.components.map(component => component.surface), ["αὐτῆς", "ἣν", "αὐτῷ"]);
    const himself = slaveBetrothal.layers.direct.tokens.find(token => token.surface === "himself");
    assert.ok(highlight(slaveBetrothal, himself.id).has(word.components[2].id));
    assert.ok(!highlight(slaveBetrothal, himself.id).has(word.components[0].id));
    const order = correspondence.find(row => row.mapping_id === "exod-21-16");
    assert.deepEqual(order.mt, ["mt/wlc/Exod/21/16", "mt/wlc/Exod/21/17"]);
    assert.deepEqual(order.lxx, ["lxx/swete/Exod/21/16", "lxx/swete/Exod/21/17"]);
}

const livestockTheft = correspondence.find(row => row.mapping_id === "exod-21-37");
if (livestockTheft) {
    assert.deepEqual(livestockTheft.mt, ["mt/wlc/Exod/21/37"]);
    assert.deepEqual(livestockTheft.lxx, ["lxx/swete/Exod/22/1"]);
    const theft = verses.find(verse => verse.id === livestockTheft.lxx[0]);
    const word = theft.source_tokens.find(token => token.surface === "ἀντὶτοῦ");
    assert.deepEqual(word.components.map(component => component.surface), ["ἀντὶ", "τοῦ"]);
    const compensation = theft.layers.direct.tokens.find(token => token.surface === "for");
    assert.ok(highlight(theft, compensation.id).has(word.components[0].id));
    assert.ok(!highlight(theft, compensation.id).has(word.components[1].id));
}

const firstBreakIn = correspondence.find(row => row.mapping_id === "exod-22-1");
if (firstBreakIn) {
    for (let number = 1; number <= 30; number += 1) {
        const passage = correspondence.find(row => row.mapping_id === `exod-22-${number}`);
        assert.deepEqual(passage.mt, [`mt/wlc/Exod/22/${number}`]);
        assert.deepEqual(passage.lxx, [`lxx/swete/Exod/22/${number + 1}`]);
    }
}

const covenantRefrains = idIndex.get("lxx/swete/Exod/23/22");
if (covenantRefrains) {
    const voices = covenantRefrains.source_tokens.filter(token => token.surface === "φωνῆς");
    const translated = covenantRefrains.layers.direct.tokens.filter(token => token.surface === "voice");
    assert.equal(voices.length, 2);
    assert.equal(translated.length, 2);
    for (const index of [0, 1]) {
        const active = highlight(covenantRefrains, translated[index].id);
        assert.ok(active.has(voices[index].components[0].id));
        assert.ok(!active.has(voices[1 - index].components[0].id));
    }
}

const sinaiAscent = correspondence.find(row => row.mapping_id === "exod-24-12");
if (sinaiAscent) {
    assert.deepEqual(sinaiAscent.mt, [12, 13, 14, 15, 16, 17, 18].map(number => `mt/wlc/Exod/24/${number}`));
    assert.deepEqual(sinaiAscent.lxx, ["lxx/swete/Exod/24/12"]);
    const passage = verses.find(verse => verse.id === sinaiAscent.lxx[0]);
    const joshua = passage.layers.direct.tokens.filter(token => token.surface === "Joshua");
    const sources = passage.source_tokens.filter(token => token.surface === "Ἰησοῦς");
    assert.equal(joshua.length, 2);
    assert.equal(sources.length, 2);
    for (const index of [0, 1]) {
        const active = highlight(passage, joshua[index].id);
        assert.ok(active.has(sources[index].components[0].id));
        assert.ok(!active.has(sources[1 - index].components[0].id));
    }
}

const tentContributions = correspondence.find(row => row.mapping_id === "exod-25-6");
if (tentContributions) {
    assert.deepEqual(tentContributions.mt, ["mt/wlc/Exod/25/6", "mt/wlc/Exod/25/7"]);
    assert.deepEqual(tentContributions.lxx, ["lxx/swete/Exod/25/6"]);
    assert.deepEqual(correspondence.find(row => row.mapping_id === "exod-25-8").lxx, ["lxx/swete/Exod/25/7"]);
    const cups = correspondence.find(row => row.mapping_id === "exod-25-33");
    assert.deepEqual(cups.mt, [33, 34, 35].map(number => `mt/wlc/Exod/25/${number}`));
    assert.deepEqual(cups.lxx, [32, 33, 34, 35].map(number => `lxx/swete/Exod/25/${number}`));
    const ends = correspondence.find(row => row.mapping_id === "exod-25-39");
    assert.deepEqual(ends.mt, ["mt/wlc/Exod/25/39", "mt/wlc/Exod/25/40"]);
    assert.deepEqual(ends.lxx, ["lxx/swete/Exod/25/39"]);
}

const northFrames = idIndex.get("lxx/swete/Exod/26/18");
if (northFrames) {
    const southFrames = idIndex.get("mt/wlc/Exod/26/18");
    assert.match(northFrames.layers.direct.text, /north/);
    assert.match(southFrames.layers.direct.text, /south/);
    const north = northFrames.layers.direct.tokens.find(token => token.surface === "north");
    const source = northFrames.source_tokens.find(token => token.surface === "βορρᾶν");
    assert.ok(highlight(northFrames, north.id).has(source.components[0].id));
}

const courtyardGate = idIndex.get("lxx/swete/Exod/27/16");
if (courtyardGate) {
    const hebrewGate = idIndex.get("mt/wlc/Exod/27/16");
    assert.match(courtyardGate.layers.direct.text, /twenty cubits high/);
    assert.match(hebrewGate.layers.direct.text, /twenty cubits long/);
    const high = courtyardGate.layers.direct.tokens.find(token => token.surface === "high");
    const source = courtyardGate.source_tokens.find(token => token.surface === "ὔψος");
    assert.ok(highlight(courtyardGate, high.id).has(source.components[0].id));
}

const breastpiece = correspondence.find(row => row.mapping_id === "exod-28-23");
if (breastpiece) {
    assert.deepEqual(breastpiece.mt, [23, 24, 25, 26, 27, 28, 29, 30].map(number => `mt/wlc/Exod/28/${number}`));
    assert.deepEqual(breastpiece.lxx, [23, 24, 25, 26].map(number => `lxx/swete/Exod/28/${number}`));
    assert.deepEqual(correspondence.find(row => row.mapping_id === "exod-28-31").lxx, ["lxx/swete/Exod/28/27"]);
    const nameStones = idIndex.get("lxx/swete/Exod/28/9");
    const stones = nameStones.layers.direct.tokens.filter(token => token.surface === "stones");
    const originals = nameStones.source_tokens.filter(token => /^λ[ίί]θους$/u.test(token.surface));
    assert.equal(stones.length, 2);
    assert.equal(originals.length, 2);
    for (const [index, stone] of stones.entries()) {
        const active = highlight(nameStones, stone.id);
        assert.ok(active.has(originals[index].components[0].id));
        assert.ok(!active.has(originals[1 - index].components[0].id));
    }
}

const ordinationBlood = correspondence.find(row => row.mapping_id === "exod-29-20");
if (ordinationBlood) {
    assert.deepEqual(ordinationBlood.mt, [20, 21].map(number => `mt/wlc/Exod/29/${number}`));
    assert.deepEqual(ordinationBlood.lxx, [20, 21].map(number => `lxx/swete/Exod/29/${number}`));
    const finalPromise = correspondence.find(row => row.mapping_id === "exod-29-45");
    assert.deepEqual(finalPromise.mt, [45, 46].map(number => `mt/wlc/Exod/29/${number}`));
    assert.deepEqual(finalPromise.lxx, ["lxx/swete/Exod/29/45"]);
    const blood = idIndex.get("lxx/swete/Exod/29/20");
    const ears = blood.layers.direct.tokens.filter(token => ["ear", "ears"].includes(token.surface));
    const originalEars = blood.source_tokens.filter(token => ["ὠτὸς", "ὤτων"].includes(token.surface));
    assert.equal(ears.length, 2);
    assert.equal(originalEars.length, 2);
    for (const [index, ear] of ears.entries()) {
        const active = highlight(blood, ear.id);
        assert.ok(active.has(originalEars[index].components[0].id));
        assert.ok(!active.has(originalEars[1 - index].components[0].id));
    }
}

const incenseAtonement = idIndex.get("mt/wlc/Exod/30/10");
if (incenseAtonement) {
    const times = incenseAtonement.layers.direct.tokens.filter(token => token.surface.toLowerCase() === "once");
    const originals = incenseAtonement.source_tokens.filter(token => token.surface.startsWith("אַחַ"));
    assert.equal(times.length, 2);
    assert.equal(originals.length, 2);
    for (const [index, token] of times.entries()) {
        const active = highlight(incenseAtonement, token.id);
        assert.ok(active.has(originals[index].components[0].id));
        assert.ok(!active.has(originals[1 - index].components[0].id));
    }
}

const tabernacleInventory = correspondence.find(row => row.mapping_id === "exod-31-8");
if (tabernacleInventory) {
    assert.deepEqual(tabernacleInventory.mt, ["mt/wlc/Exod/31/8", "mt/wlc/Exod/31/9"]);
    assert.deepEqual(tabernacleInventory.lxx, ["lxx/swete/Exod/31/8", "lxx/swete/Exod/31/9"]);
    const lxx = idIndex.get("lxx/swete/Exod/31/8");
    assert.match(lxx.layers.direct.text, /^the altars/);
}

const wineShouts = idIndex.get("lxx/swete/Exod/32/18");
if (wineShouts) {
    const compound = wineShouts.source_tokens.find(token => token.surface === "ἐξαρχόντωνοἴνου");
    const wine = wineShouts.layers.direct.tokens.find(token => token.surface === "wine");
    assert.equal(compound.components.length, 2);
    const active = highlight(wineShouts, wine.id);
    assert.ok(active.has(compound.components[1].id));
    assert.ok(!active.has(compound.components[0].id));
}

const withPresence = idIndex.get("mt/wlc/Exod/33/15");
if (withPresence) {
    const greek = idIndex.get("lxx/swete/Exod/33/15");
    assert.match(withPresence.layers.direct.text, /bring us up/);
    assert.match(greek.layers.direct.text, /bring me up/);
    const me = greek.layers.direct.tokens.find(token => token.surface === "me");
    const meSource = greek.source_tokens.find(token => token.surface === "με");
    assert.ok(highlight(greek, me.id).has(meSource.components[0].id));
}

const mercyName = idIndex.get("lxx/swete/Exod/34/6");
if (mercyName) {
    const joined = mercyName.source_tokens.find(token => token.components?.length === 2);
    assert.ok(joined);
    const god = mercyName.layers.direct.tokens.find(token => token.surface === "God");
    const compassionate = mercyName.layers.direct.tokens.find(token => token.surface === "compassionate");
    const [godPart, compassionPart] = joined.components;
    assert.ok(highlight(mercyName, god.id).has(godPart.id));
    assert.ok(!highlight(mercyName, god.id).has(compassionPart.id));
    assert.ok(highlight(mercyName, compassionate.id).has(compassionPart.id));
    assert.ok(!highlight(mercyName, compassionate.id).has(godPart.id));
}

const offeringInventory = correspondence.find(row => row.mapping_id === "exod-35-8");
if (offeringInventory) {
    const nativeRange = Array.from({length: 12}, (_, index) => index + 8);
    assert.deepEqual(offeringInventory.mt, nativeRange.map(verse => `mt/wlc/Exod/35/${verse}`));
    assert.deepEqual(offeringInventory.lxx, nativeRange.map(verse => `lxx/swete/Exod/35/${verse}`));
    const ending = idIndex.get("lxx/swete/Exod/35/35");
    const heading = ending.source_tokens.find(token => token.surface.trim() === "XXXVI");
    assert.equal(heading.kind, "punctuation");
    assert.doesNotMatch(ending.layers.transliteration.text, /XXXVI/u);
}

const tentConstruction = correspondence.find(row => row.mapping_id === "exod-36-8");
if (tentConstruction) {
    assert.deepEqual(tentConstruction.lxx, ["lxx/swete/Exod/37/1", "lxx/swete/Exod/37/2"]);
    assert.equal(tentConstruction.mt.length, 27);
    assert.deepEqual(correspondence.find(row => row.mapping_id === "exod-36-35").lxx, ["lxx/swete/Exod/37/3"]);
    const verse = idIndex.get("lxx/swete/Exod/36/1");
    assert.equal(verse.source_tokens.find(token => token.surface === "XXXVI").kind, "punctuation");
}

const arkConstruction = correspondence.find(row => row.mapping_id === "exod-37-1");
if (arkConstruction) {
    assert.deepEqual(arkConstruction.lxx, ["lxx/swete/Exod/38/1"]);
    const vessels = correspondence.find(row => row.mapping_id === "exod-37-10");
    assert.deepEqual(vessels.lxx, [9, 10, 11, 12].map(number => `lxx/swete/Exod/38/${number}`));
    assert.equal(vessels.mt.length, 7);
}

const sanctuaryGold = correspondence.find(row => row.mapping_id === "exod-38-24");
if (sanctuaryGold) {
    assert.deepEqual(sanctuaryGold.lxx, Array.from({length: 10}, (_, index) => `lxx/swete/Exod/39/${index + 1}`));
    const hebrew = idIndex.get("mt/wlc/Exod/38/24");
    const greek = idIndex.get("lxx/swete/Exod/39/1");
    assert.match(hebrew.layers.direct.text, /730/);
    assert.match(greek.layers.direct.text, /720/);
    const twenty = greek.source_tokens.filter(token => token.surface === "εἴκοσι");
    assert.equal(twenty.length, 2);
    const shekels = greek.layers.direct.tokens.find(token => token.surface === "720");
    const active = highlight(greek, shekels.id);
    assert.ok(active.has(twenty[1].components[0].id));
    assert.ok(!active.has(twenty[0].components[0].id));
}

const priestlyGarments = correspondence.find(row => row.mapping_id === "exod-39-1");
if (priestlyGarments) {
    assert.deepEqual(priestlyGarments.lxx, ["lxx/swete/Exod/36/8"]);
    const attachments = correspondence.find(row => row.mapping_id === "exod-39-16");
    assert.equal(attachments.mt.length, 6);
    assert.deepEqual(attachments.lxx, Array.from({length: 7}, (_, index) => `lxx/swete/Exod/36/${index + 23}`));
    const completion = correspondence.find(row => row.mapping_id === "exod-39-32");
    assert.deepEqual(completion.lxx, [11, 12, 13].map(number => `lxx/swete/Exod/39/${number}`));

    const hem = idIndex.get("mt/wlc/Exod/39/26");
    const bells = hem.layers.direct.tokens.filter(token => token.surface === "bell");
    const originals = hem.source_tokens.filter(token => token.surface.startsWith("פַּעֲמֹ"));
    assert.equal(bells.length, 2);
    assert.equal(originals.length, 2);
    for (const [index, bell] of bells.entries()) {
        const active = highlight(hem, bell.id);
        assert.ok(active.has(originals[index].components[0].id));
        assert.ok(!active.has(originals[1 - index].components[0].id));
    }
    const sweteHem = idIndex.get("lxx/swete/Exod/36/34");
    assert.equal(sweteHem.layers.direct.tokens.filter(token => token.surface === "bell").length, 1);
    const cords = idIndex.get("lxx/swete/Exod/36/25");
    assert.equal(cords.source_tokens.find(token => token.surface.trim() === "(18)").kind, "punctuation");
    assert.doesNotMatch(cords.layers.transliteration.text, /\(18\)/u);
}

const arkInstallation = correspondence.find(row => row.mapping_id === "exod-40-20");
if (arkInstallation) {
    assert.deepEqual(arkInstallation.lxx, ["lxx/swete/Exod/40/18"]);
    const altar = correspondence.find(row => row.mapping_id === "exod-40-28");
    assert.deepEqual(altar.mt, [28, 29, 30, 31, 32].map(number => `mt/wlc/Exod/40/${number}`));
    assert.deepEqual(altar.lxx, ["lxx/swete/Exod/40/26"]);

    const mt = idIndex.get("mt/wlc/Exod/40/20");
    const lxx = idIndex.get("lxx/swete/Exod/40/18");
    assert.match(mt.layers.direct.text, /poles on the ark/);
    assert.match(lxx.layers.direct.text, /poles under the ark/);
    for (const [record, spelling, count] of [[mt, /^ארן$/u, 3], [lxx, /^κιβωτον$/u, 2]]) {
        const sourceArks = record.source_tokens.flatMap(token =>
            (token.components ?? []).filter(component =>
                spelling.test(component.surface.normalize("NFD").replace(/\p{M}/gu, ""))));
        assert.equal(sourceArks.length, count);
        const arks = record.layers.direct.tokens.filter(token => token.surface === "ark");
        assert.equal(sourceArks.length, arks.length);
        for (const [index, ark] of arks.entries()) {
            const active = highlight(record, ark.id);
            for (const [sourceIndex, source] of sourceArks.entries()) {
                assert.equal(active.has(source.id), sourceIndex === index);
            }
        }
    }
}

const danielCourt = idIndex.get("lxx/swete-old-greek/Dan/1/20");
if (danielCourt) {
    assert.equal(danielCourt.native_reference, "Dan 1:20");
    assert.match(danielCourt.layers.direct.text, /appointed them rulers/);
    const mt = idIndex.get("mt/wlc/Dan/1/20");
    assert.doesNotMatch(mt.layers.direct.text, /appointed/);
    const kingdom = danielCourt.layers.direct.tokens.filter(token => token.surface === "kingdom");
    const sources = danielCourt.source_tokens.filter(token => token.surface === "βασιλείᾳ");
    assert.equal(kingdom.length, 2);
    assert.equal(sources.length, 2);
    for (const [index, token] of kingdom.entries()) {
        const active = highlight(danielCourt, token.id);
        assert.ok(active.has(sources[index].components[0].id));
        assert.ok(!active.has(sources[1 - index].components[0].id));
    }
    const opening = idIndex.get("lxx/swete-old-greek/Dan/1/1");
    assert.equal(opening.source_tokens[0].surface, "ΕΙΙΙ");
    assert.equal(opening.source_tokens[0].kind, "punctuation");
}

const danielLanguage = idIndex.get("mt/wlc/Dan/2/4");
if (danielLanguage) {
    assert.deepEqual(danielLanguage, language_fixture);
    const transition = danielLanguage.source_tokens.filter(token => token.kind === "word");
    assert.deepEqual(transition.slice(0, 7).map(token => token.language),
        ["hbo", "hbo", "hbo", "hbo", "arc", "arc", "arc"]);
    const nextVerse = idIndex.get("mt/wlc/Dan/2/5");
    assert.deepEqual(new Set(nextVerse.source_tokens.filter(token => token.kind === "word").map(token => token.language)),
        new Set(["arc"]));
    const address = idIndex.get("lxx/swete-old-greek/Dan/2/4");
    assert.match(address.layers.direct.text, /O lord king/);
    const answer = address.layers.direct.tokens.find(token => token.surface === "interpretation");
    const interpretation = address.source_tokens.find(token => token.surface === "σύγκρισιν");
    assert.ok(highlight(address, answer.id).has(interpretation.components[0].id));
}

const danielStone = idIndex.get("lxx/swete-old-greek/Dan/2/34");
if (danielStone) {
    const mtStone = idIndex.get("mt/wlc/Dan/2/34");
    assert.doesNotMatch(mtStone.layers.direct.text, /mountain/);
    assert.match(danielStone.layers.direct.text, /from a mountain/);
    const mountain = danielStone.layers.direct.tokens.find(token => token.surface === "mountain");
    const stone = danielStone.source_tokens.find(token => token.surface === "λίθος");
    const mountainSource = danielStone.source_tokens.find(token => token.surface === "ὄρους");
    const active = highlight(danielStone, mountain.id);
    assert.ok(active.has(mountainSource.components[0].id));
    assert.ok(!active.has(stone.components[0].id));
}

const furnace = correspondence.find(row => row.mapping_id === "dan-3-24");
if (furnace) {
    assert.deepEqual(furnace.mt, ["mt/wlc/Dan/3/24"]);
    assert.deepEqual(furnace.lxx, ["lxx/swete-old-greek/Dan/3/91"]);
    const greek = verses.filter(verse => verse.id.startsWith("lxx/swete-old-greek/Dan/3/"));
    assert.equal(greek.length, 33);
    assert.deepEqual(greek.map(verse => +verse.id.split("/")[4]),
        [...Array.from({length: 23}, (_, index) => index + 1),
         ...Array.from({length: 10}, (_, index) => index + 91)]);
    const escape = idIndex.get("lxx/swete-old-greek/Dan/3/92");
    const mt = idIndex.get("mt/wlc/Dan/3/25");
    assert.match(mt.layers.direct.text, /son of gods/);
    assert.match(escape.layers.direct.text, /angel of God/);
    const angel = escape.layers.direct.tokens.find(token => token.surface === "angel");
    const angelSource = escape.source_tokens.find(token => token.surface === "ἀγγέλου");
    const godSource = escape.source_tokens.find(token => token.surface === "θεοῦ");
    const active = highlight(escape, angel.id);
    assert.ok(active.has(angelSource.components[0].id));
    assert.ok(!active.has(godSource.components[0].id));
}

checkChapterRegressions({ verses, correspondence });
await runPublishedChapterRegressions({ verses, correspondence });
