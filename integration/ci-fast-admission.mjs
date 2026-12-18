// Fast admission is deliberately separate from the legacy full-fallback classifier.
import {appendFileSync} from "node:fs";
import {pathToFileURL} from "node:url";

const objectId = /^[0-9a-f]{40}$/;
const allowed = new Set(["integration/index.html", "integration/readers.test.mjs", "docs/DEVELOPMENT-ROADMAP.md"]);

export function validateIntent({event, branch, attempt, message, head}) {
  if (event !== "push" || !/^study\/.+/.test(branch ?? "") || String(attempt) !== "1" || !objectId.test(head ?? "")) {
    throw Error("Fast verification requires a first-attempt push of an exact SHA on a study branch");
  }
  const tags = (message ?? "").match(/\[verify:[^\]\r\n]*\]/gi) ?? [];
  if (tags.length !== 1 || tags[0] !== "[verify:fast]" || /^Request (?:private preview|public candidate):/im.test(message ?? "")) {
    throw Error("Fast verification needs exactly one [verify:fast] and no release request");
  }
}

export function validateComparison({base, head, comparison: c}) {
  if (!objectId.test(base ?? "") || !objectId.test(head ?? "") ||
      c?.status !== "ahead" || c.base_commit?.sha !== base || c.merge_base_commit?.sha !== base ||
      c.behind_by !== 0 || !Number.isInteger(c.total_commits) || c.total_commits < 1 || c.total_commits > 50 ||
      c.ahead_by !== c.total_commits || !Array.isArray(c.commits) || c.commits.length !== c.total_commits ||
      c.commits.at(-1)?.sha !== head || !Array.isArray(c.files) || !c.files.length || c.files.length > allowed.size ||
      new Set(c.files.map(f => f?.filename)).size !== c.files.length ||
      !c.files.every(f => allowed.has(f?.filename) && ["added", "modified"].includes(f.status) && !f.previous_filename)) {
    throw Error("Fast verification rejected an unknown, divergent, incomplete or out-of-scope comparison; no full audit started");
  }
}

export async function main(env = process.env, get = fetch) {
  const head = env.GITHUB_SHA;
  validateIntent({event: env.GITHUB_EVENT_NAME, branch: env.GITHUB_REF_NAME, attempt: env.GITHUB_RUN_ATTEMPT, message: env.DB_HEAD_MESSAGE, head});
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(env.GITHUB_REPOSITORY ?? "") || !env.DB_COMPARE_TOKEN) {
    throw Error("Trusted repository or read credential unavailable");
  }
  const origin = "https://api.github.com/repos/" + env.GITHUB_REPOSITORY;
  async function json(path) {
    const response = await get(origin + path, {
      headers: {Authorization: "Bearer " + env.DB_COMPARE_TOKEN, Accept: "application/vnd.github+json"},
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw Error("GitHub comparison read failed: HTTP " + response.status);
    return response.json();
  }
  const base = (await json("/git/ref/heads/main")).object?.sha;
  if (!objectId.test(base ?? "")) throw Error("Cannot resolve trusted main");
  const c = await json("/compare/" + base + "..." + head + "?per_page=100");
  validateComparison({base, head, comparison: c});
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, "Fast feature verification only. No release approval.\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
