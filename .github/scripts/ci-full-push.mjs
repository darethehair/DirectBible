import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const repo = 'darethehair/DirectBible';
const repoId = 1494492053;
const owner = 'darethehair';
const objectId = /^[a-f0-9]{40}$/;
const states = ['queued', 'requested', 'waiting', 'pending', 'in_progress'];

export function validatePush(env, event, trustedMain) {
  const head = env.GITHUB_SHA;
  const ref = 'refs/heads/release/full/' + head;
  const message = event.head_commit?.message;
  const tags = typeof message === 'string' ? message.match(/\[verify:[^\]\r\n]*\]/gi) ?? [] : [];
  if (!objectId.test(head ?? '') || !objectId.test(trustedMain ?? '') ||
      env.GITHUB_REPOSITORY !== repo || env.GITHUB_REPOSITORY_ID !== String(repoId) ||
      env.GITHUB_ACTOR?.toLowerCase() !== owner || env.GITHUB_TRIGGERING_ACTOR?.toLowerCase() !== owner ||
      env.GITHUB_RUN_ATTEMPT !== '1' || !/^[1-9]\d*$/.test(env.GITHUB_RUN_ID ?? '') ||
      env.GITHUB_EVENT_NAME !== 'push' || env.GITHUB_WORKFLOW_SHA !== head ||
      env.GITHUB_WORKFLOW_REF !== repo + '/.github/workflows/reuse-readers.yml@' + ref ||
      env.GITHUB_REF !== ref || event.ref !== ref ||
      event.repository?.id !== repoId || event.repository?.full_name !== repo ||
      event.sender?.login?.toLowerCase() !== owner ||
      event.created !== true || event.deleted !== false || event.forced !== false ||
      event.before !== '0'.repeat(40) || event.after !== head || event.head_commit?.id !== head ||
      tags.length !== 1 || tags[0] !== '[verify:full]' ||
      !message.split(/\r?\n/, 1)[0].endsWith(' [verify:full]') ||
      /\[(?:skip ci|ci skip|no ci|skip actions|actions skip)\]|^skip-checks\s*:\s*true\b|^Request (?:private preview|public candidate):/im.test(message)) {
    throw Error('Expected a first-attempt owner push creating release/full/<exact SHA> with one [verify:full]');
  }
  return { head, ref, currentRun: env.GITHUB_RUN_ID, trustedMain };
}

export async function checkAdmission(context, read) {
  const { head, ref, currentRun, trustedMain } = context;
  const mainRef = '/git/ref/heads/main';
  const result = await Promise.all([
    read(mainRef), read('/git/ref/' + ref.slice(5)),
    read('/compare/' + trustedMain + '...' + head + '?per_page=1'),
    ...states.map(status => read('/actions/runs?status=' + status + '&per_page=100')),
  ]);
  const [main, candidate, comparison, ...queue] = result;
  if (main?.ref !== 'refs/heads/main' || main.object?.sha !== trustedMain ||
      main.object?.type !== 'commit' || candidate?.ref !== ref ||
      candidate.object?.sha !== head || candidate.object?.type !== 'commit' ||
      comparison?.status !== 'ahead' || comparison.behind_by !== 0 ||
      comparison.base_commit?.sha !== trustedMain || comparison.merge_base_commit?.sha !== trustedMain) {
    throw Error('Exact candidate ref or current trusted-main ancestry could not be verified');
  }
  for (const page of queue) {
    if (!Array.isArray(page?.workflow_runs) || page.total_count !== page.workflow_runs.length ||
        page.workflow_runs.some(run => String(run?.id) !== currentRun || run.head_sha !== head || run.run_attempt !== 1)) {
      throw Error('Another active Actions run exists, or the queue could not be verified');
    }
  }
}

async function run(env) {
  if (!env.DB_ACTIONS_READ) throw Error('Read-only queue access unavailable');
  const context = validatePush(env, JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, 'utf8')), env.DB_TRUSTED_MAIN);
  await checkAdmission(context, async path => {
    const response = await fetch('https://api.github.com/repos/' + repo + path, {
      headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + env.DB_ACTIONS_READ },
      signal: AbortSignal.timeout(8000), redirect: 'error',
    });
    if (!response.ok) throw Error('GitHub admission read failed: HTTP ' + response.status);
    return response.json();
  });
  console.log('Authorized reuse-only release source ' + context.head + ' against ' + context.trustedMain);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run(process.env).catch(error => { console.error(error.message); process.exitCode = 1; });
}
