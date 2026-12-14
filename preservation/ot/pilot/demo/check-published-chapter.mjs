import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import { checkUnicodeSpans, checkOccurrenceAccounting } from "./record-checks.mjs";
import { checkChapterRegressions } from "./chapter-checks.mjs";

const chapter = JSON.parse(readFileSync(process.argv[2], "utf8"));
for (const verse of chapter.verses) {
    checkUnicodeSpans(verse);
    checkOccurrenceAccounting(verse);
}
checkChapterRegressions(chapter);
if (process.argv[3]) {
    const focused = await import(pathToFileURL(process.argv[3]));
    focused.check(chapter);
}
console.log(`Published chapter exact Unicode, occurrence accounting and passage regressions passed (${chapter.verses.length} records).`);
