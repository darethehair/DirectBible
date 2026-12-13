#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
[[ -f nt/reader-lab.html && -f ot/index.html && -f reader-provenance.json ]] || { echo "Run this script from the extracted DirectBible preview."; exit 1; }
command -v gh >/dev/null || { echo "Install GitHub CLI (gh), then run gh auth login."; exit 1; }
gh auth status >/dev/null 2>&1 || { echo "Run gh auth login first."; exit 1; }
repo=darethehair/DirectBible
# Only install a shell explicitly selected by commit; default to last verified preview.
revision="${1:-77f8716953e57c7cb171f9494966080b4dc1eca7}"
[[ "$revision" =~ ^[0-9a-f]{40}$ ]] || { echo "Specify an exact 40-character Git commit."; exit 1; }
tmp=$(mktemp .directbible-index.XXXXXX)
trap 'rm -f "$tmp"' EXIT
gh api -H 'Accept: application/vnd.github.raw+json' "repos/$repo/contents/integration/index.html?ref=$revision" > "$tmp"
grep -q '<title>DirectBible' "$tmp"
grep -q 'nt/reader-lab.html' "$tmp"
grep -q 'ot/index.html' "$tmp"
if cmp -s index.html "$tmp"; then echo "Already up to date."; exit 0; fi
cp -p index.html index.html.previous
chmod 644 "$tmp"
mv -f "$tmp" index.html
echo "Updated shell to $revision. Refresh Firefox (Ctrl+Shift+R)."
echo "Original reader assets, settings and audio remain unchanged."
