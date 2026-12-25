import test from 'node:test';
import assert from 'node:assert/strict';
import {identityMatch,match,spans,parentRomanSpans,maybeAsciiMatch} from '../integration/offline/word-search-core.mjs';
test('identity is scoped by witness and retains explicit suffixes',()=>{
 assert.ok(identityMatch('G2962G','G02962','nt'));
 assert.ok(identityMatch('G2962H','G2962','nt'));
 assert.ok(!identityMatch('G2962H','G2962G','nt'));
 assert.ok(identityMatch('oshb:430','H0430','mt'));
 assert.ok(identityMatch('oshb:1254 a','H1254','mt'));
 assert.ok(!identityMatch('oshb:1254 a','H1254b','mt'));
 assert.ok(!identityMatch('pilot-grc:κύριος','G2962','lxx'));
 assert.ok(identityMatch('pilot-grc:κύριος','κύριος','lxx'));
 assert.ok(!identityMatch('pilot-grc:κύριος','κύριος','scroll'));
});
test('phrase matching preserves separate rendered and native word groups',()=>{
 const row=['mt/wlc/Isa/8/10','עִמָּנוּ אֵל','ʿimmā nū ʾēl','with us God','God is with us',[],[],0,[['ʿimmānū',0,8],['ʾēl',9,12]]];
 assert.deepEqual(match(row,'God with us','direct','mt'),[]);
 assert.deepEqual(match(row,'God is with us','direct','mt'),['direct']);
 assert.deepEqual(match(row,'immanu el','transliteration','mt'),['transliteration']);
 assert.deepEqual(match(row,'עמנו אל','original','mt'),['original']);
 assert.ok(parentRomanSpans(row,'immanu el','mt').length);
 assert.equal(spans('God is with us','God with us','direct','mt').length,0);
});
test('absence screen fails open for unknown and lexical queries',()=>{
 assert.ok(maybeAsciiMatch({},'immanuel','all'));
 assert.ok(maybeAsciiMatch({asciiPresence:'AA=='},'immanuel','all'));
 assert.ok(maybeAsciiMatch({asciiPresence:'AA=='},'G2962','identity'));
 assert.ok(maybeAsciiMatch({asciiPresence:'AA=='},'עִמָּנוּ אֵל','original'));
});
