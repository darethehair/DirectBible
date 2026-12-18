import assert from 'node:assert/strict';
import test from 'node:test';
import { validatePush, checkAdmission } from '../.github/scripts/ci-full-push.mjs';

const base = 'b'.repeat(40), head = 'a'.repeat(40), other = 'c'.repeat(40);
const repo = 'darethehair/DirectBible', ref = 'refs/heads/release/full/' + head;
const env = {
  GITHUB_SHA: head, GITHUB_REPOSITORY: repo, GITHUB_REPOSITORY_ID: '1494492053',
  GITHUB_ACTOR: 'darethehair', GITHUB_TRIGGERING_ACTOR: 'darethehair', GITHUB_EVENT_NAME: 'push',
  GITHUB_RUN_ATTEMPT: '1', GITHUB_RUN_ID: '7501', GITHUB_REF: ref, GITHUB_WORKFLOW_SHA: head,
  GITHUB_WORKFLOW_REF: repo + '/.github/workflows/reuse-readers.yml@' + ref,
};
const event = {
  ref, before: '0'.repeat(40), after: head, created: true, deleted: false, forced: false,
  repository: { id:1494492053, full_name:repo }, sender:{login:'darethehair'},
  head_commit:{ id:head, message:'Release candidate [verify:full]' },
};
const context = validatePush(env,event,base);
test('accept first owner push to a ref named for the exact commit', () => assert.equal(context.head,head));
for (const [key,value] of Object.entries({
  GITHUB_SHA: other, GITHUB_ACTOR: 'different-user', GITHUB_TRIGGERING_ACTOR: 'different-user',
  GITHUB_EVENT_NAME:'workflow_dispatch', GITHUB_RUN_ATTEMPT:'2', GITHUB_REF:'refs/heads/main',
  GITHUB_WORKFLOW_SHA: other, GITHUB_WORKFLOW_REF:'other/.github/workflows/reuse-readers.yml@'+ref,
  GITHUB_REPOSITORY: 'other/DirectBible', GITHUB_REPOSITORY_ID:'1', GITHUB_RUN_ID:'0',
})) test('reject runner context ' + key, () => assert.throws(() => validatePush({...env,[key]: value},event,base)));
for (const [key,value] of Object.entries({
 before:base,after:other,created:false,deleted:true,forced:true,ref:'refs/tags/release',
 sender:{login:'another-user'},repository:{id:1,full_name:repo},
 head_commit:{id:other,message:'Release candidate [verify:full]'},
})) test('reject invalid push event ' + key, () => assert.throws(() => validatePush(env,{...event,[key]:value},base)));
for (const message of [
 'Release','Release [verify:fast]','Release [VERIFY:FULL]','Release [verify:cold]',
 'Release [verify:full] [verify:full]','Release [verify:fast] [verify:full]',
 'Release [verify:full]\n\n[skip ci]','Request public candidate: Release [verify:full]',
 'Release\n[verify:full]','Release [verify:full]\n\nskip-checks: true',
]) test('reject ambiguous or unauthorized message ' + message, () =>
 assert.throws(() => validatePush(env,{...event,head_commit:{id:head,message}},base)));

const same = {id:7501,head_sha:head,run_attempt:1};
const api = (override = {}, seen = []) => async path => {
  seen.push(path);
  if (Object.hasOwn(override,path)) {
    if (override[path] instanceof Error) throw override[path];
    return override[path];
  }
  if (path === '/git/ref/heads/main') return {ref:'refs/heads/main',object:{sha:base,type:'commit'}};
  if (path === '/git/ref/' + ref.slice(5)) return {ref,object:{sha:head,type:'commit'}};
  if (path.startsWith('/compare/')) return {status:'ahead',behind_by:0,base_commit:{sha:base},merge_base_commit:{sha:base}};
  return {total_count:1,workflow_runs:[same]};
};
const active='/actions/runs?status=in_progress&per_page=100';
test('admission checks eight read-only endpoints, ignores only the current run', async () => {
 const seen = [];
 await checkAdmission(context,api({},seen));
 assert.equal(seen.length,8);
});
for (const [reason,overrides] of Object.entries({
 'queue occupied':{[active]:{total_count:2,workflow_runs:[same,{...same,id:7502}]}},
 'possible truncated queue':{[active]:{total_count:101,workflow_runs:[same]}},
 'wrong run attempt':{[active]:{total_count:1,workflow_runs:[{...same,run_attempt:2}]}},
 'same run ID but wrong SHA':{[active]:{total_count:1,workflow_runs:[{...same,head_sha:other}]}},
 'API down':{[active]:new Error('API down')},
 'main advanced':{'/git/ref/heads/main':{ref:'refs/heads/main',object:{sha:other,type:'commit'}}},
 'candidate moved':{['/git/ref/'+ref.slice(5)]:{ref,object:{sha:other,type:'commit'}}},
 'candidate behind main':{['/compare/'+base+'...'+head+'?per_page=1']:{status:'diverged',behind_by:1}},
})) test('fail closed: ' + reason, async () => assert.rejects(checkAdmission(context,api(overrides))));
