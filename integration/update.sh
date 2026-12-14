#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)"
cd -- "$(dirname -- "$root")"
if [[ "${1:-}" == "--rollback" ]]; then
  python3 "$root/release.py" rollback "$root"
else
  python3 "$root/release.py" install "$root" "$@"
fi
