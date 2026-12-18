import test from "node:test";
import assert from "node:assert/strict";
import {main, validateIntent, validateComparison} from "../integration/ci-fast-admission.mjs";

const base = "a".repeat(40), head = "b".repeat(40);
const intent = {event:"push", branch:"study/mobile-chapter-navigation", attempt:"1", message:"Fix route [verify:fast]", head};
const input = {base, head, comparison:{
  status:"ahead", base_commit:{sha:base}, merge_base_commit:{sha:base}, ahead_by:1, behind_by:0, total_commits:1,
  commits:[{sha:head}], files:[{filename:"integration/readers.test.mjs",status:"modified"}],
}};
test("passes the exact scoped repair", () => { validateIntent(intent); validateComparison(input); });
for (const bad of [
  {event:"workflow_dispatch"}, {branch:"main"}, {attempt:"2"}, {head:"main"}, {message:""},
  {message:"[verify:cold]"}, {message:"[VERIFY:FAST]"}, {message:"[verify:fast] [verify:fast]"},
  {message:"[verify:fast] [verify:oops]"}, {message:"Request private preview: x [verify:fast]"},
  {message:"Request public candidate: x [verify:fast]"},
]) test("rejects intent " + JSON.stringify(bad), () => assert.throws(() => validateIntent({...intent,...bad})));

for (const bad of [
  {status:"diverged"}, {behind_by:1}, {base_commit:{sha:head}}, {merge_base_commit:{sha:head}},
  {total_commits:51}, {ahead_by:2}, {commits:[]}, {commits:[{sha:base}]}, {files:[]},
  {files:[{filename:".github/workflows/verify-fast.yml",status:"modified"}]},
  {files:[{filename:"integration/editorial_evidence.py",status:"modified"}]},
  {files:[{filename:"integration/readers.test.mjs",status:"renamed",previous_filename:"x"}]},
  {files:[...input.comparison.files,...input.comparison.files]},
]) test("rejects comparison " + JSON.stringify(bad), () => assert.throws(() => validateComparison({...input,comparison:{...input.comparison,...bad}})));

const env = {GITHUB_SHA:head, GITHUB_EVENT_NAME:"push", GITHUB_REF_NAME:intent.branch, GITHUB_RUN_ATTEMPT:"1",
             DB_HEAD_MESSAGE:intent.message, GITHUB_REPOSITORY:"darethehair/DirectBible", DB_COMPARE_TOKEN:"dummy"};
test("does only two pinned reads on success", async () => {
  const urls = [];
  await main(env, async (url, opts) => {
    urls.push(url); assert.equal(opts.redirect,"error");
    return {ok:true,json:async()=>urls.length===1?{object:{sha:base}}:input.comparison};
  });
  assert.deepEqual(urls,["https://api.github.com/repos/darethehair/DirectBible/git/ref/heads/main",
    "https://api.github.com/repos/darethehair/DirectBible/compare/"+base+"..."+head+"?per_page=100"]);
});
test("API outage aborts immediately; no retry or full fallback", async () => {
  let calls=0;
  await assert.rejects(main(env,async()=>{calls++;return {ok:false,status:503};}),/503/);
  assert.equal(calls,1);
});
