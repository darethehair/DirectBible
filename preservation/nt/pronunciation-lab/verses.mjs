import {monotonicGreek} from './audio-cache.mjs';
// Display text is biblical text; Hebrew cantillation omitted for this speech test.
// Hebrew cues are manually prepared modern-Israeli approximations, not certified
// historical readings or a general Hebrew grapheme-to-phoneme converter.
export const verseSamples={
 pocket:[
  {ref:'John 11:35',text:'ἐδάκρυσεν ὁ Ἰησοῦς.'},
  {ref:'John 1:1',text:'Ἐν ἀρχῇ ἦν ὁ λόγος, καὶ ὁ λόγος ἦν πρὸς τὸν θεόν, καὶ θεὸς ἦν ὁ λόγος.'},
  {ref:'John 1:3',text:'πάντα δι’ αὐτοῦ ἐγένετο, καὶ χωρὶς αὐτοῦ ἐγένετο οὐδὲ ἕν. ὃ γέγονεν'},
  {ref:'John 3:16',text:'Οὕτως γὰρ ἠγάπησεν ὁ θεὸς τὸν κόσμον, ὥστε τὸν υἱὸν τὸν μονογενῆ ἔδωκεν, ἵνα πᾶς ὁ πιστεύων εἰς αὐτὸν μὴ ἀπόληται ἀλλ’ ἔχῃ ζωὴν αἰώνιον.'}
 ],
 hebrew:[
  {ref:'Genesis 1:3',text:'וַיֹּאמֶר אֱלֹהִים יְהִי אוֹר וַיְהִי־אוֹר׃',cue:'vaˈjomer ʔeloˈhim jəˈhi ʔor vajəˈhi ʔor.'},
  {ref:'Genesis 1:1',text:'בְּרֵאשִׁית בָּרָא אֱלֹהִים אֵת הַשָּׁמַיִם וְאֵת הָאָרֶץ׃',cue:'bəreˈʃit baˈra ʔeloˈhim ʔet haʃaˈmajim veʔet haˈʔarets.'},
  {ref:'Genesis 1:4',text:'וַיַּרְא אֱלֹהִים אֶת־הָאוֹר כִּי־טוֹב וַיַּבְדֵּל אֱלֹהִים בֵּין הָאוֹר וּבֵין הַחֹשֶׁךְ׃',cue:'vaˈjar ʔeloˈhim ʔet haˈʔor ki tov vajaˈvdel ʔeloˈhim bejn haˈʔor uvejn haˈxoʃex.'}
 ]
};
export function greekVerseInput(text){
 const raw=String(text).trim();
 const normalized=monotonicGreek(raw).replace(/\s+/gu,' ');
 if(!/\p{Script=Greek}/u.test(normalized)||!/^[\p{Script=Greek}\p{M}\s.,;:!?··’‘'ʼ᾽—–-]+$/u.test(normalized))throw Error('Enter Greek text only, with ordinary punctuation.');
 if(Array.from(normalized).length>400)throw Error('Limit this experiment to 400 Greek characters.');
 return /[.!?;…]$/u.test(normalized)?normalized:normalized+'.';
}
export function verseMetrics(ms,samples,rate){
 const seconds=samples/rate,elapsed=ms/1000;
 if(!Number.isFinite(elapsed)||elapsed<=0||!Number.isFinite(seconds)||seconds<=0)throw Error('Invalid generation measurements.');
 return {elapsed,seconds,rtfx:seconds/elapsed};
}
