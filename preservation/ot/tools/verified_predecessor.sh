#!/usr/bin/env bash
# GitHub push only. Caller checks this exact repository, main ref, and event.before.
# Download from the successful immutable run, never a pull request or Pages cache.
set -euo pipefail
repo=${1:?repository}; before=${2:?commit}; destination=${3:?output directory}
[[ $repo =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ && $before =~ ^[0-9a-f]{40}$ ]]
run=$(gh api "repos/$repo/actions/workflows/pilot-audit.yml/runs?head_sha=$before&event=push&status=success&branch=main&per_page=10" \
  --jq ".workflow_runs | map(select(.event==\"push\" and .head_sha==\"$before\" and .head_branch==\"main\" and .conclusion==\"success\")) | first | .id // empty")
[[ $run =~ ^[0-9]+$ ]]
artifact=$(gh api "repos/$repo/actions/runs/$run/artifacts" \
  --jq '[.artifacts[]|select(.name=="experimental-ot-preview" and .expired==false)]|if length==1 then .[0].id else empty end')
[[ $artifact =~ ^[0-9]+$ ]]
mkdir -p "$destination"
[[ -z $(ls -A "$destination") ]]
gh run download "$run" --repo "$repo" -n experimental-ot-preview -D "$destination"
python tools/release_certificate.py check "$before" "$destination/corpus/index.json" "$destination/release-verification.json"
