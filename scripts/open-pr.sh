#!/usr/bin/env bash
# Commits whatever fixforge changed to a new branch and opens a pull request.
set -euo pipefail

out() { [[ -n "${GITHUB_OUTPUT:-}" ]] && echo "$1" >> "$GITHUB_OUTPUT" || true; }

if [[ -z "$(git status --porcelain -- . ':!.fixforge' ':!.mendai' ':!.codemender')" ]]; then
  echo "FixForgeAI made no changes; no pull request needed."
  out "changed=false"
  exit 0
fi
out "changed=true"

base="${FIXFORGE_BASE:-}"
if [[ -z "$base" ]]; then
  base="$(git rev-parse --abbrev-ref HEAD)"
  [[ "$base" == "HEAD" ]] && base="${GITHUB_HEAD_REF:-${GITHUB_REF_NAME:-main}}"
fi
branch="fixforge/${FIXFORGE_CMD:-fix}-${GITHUB_RUN_ID:-$(date +%s)}"

git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git checkout -b "$branch"
git add -A -- . ':!.fixforge' ':!.mendai' ':!.codemender'
git commit -q -m "fixforge: automatic ${FIXFORGE_CMD:-fix}"
git push -q origin "$branch"

log="${RUNNER_TEMP:-/tmp}/fixforge.log"
body="${RUNNER_TEMP:-/tmp}/fixforge-pr.md"
{
  echo "FixForgeAI ran \`${FIXFORGE_CMD:-fix}\` (${FIXFORGE_PLAN:-free} plan) and made these changes. Review them before merging."
  echo
  echo "### Changed files"
  git diff --stat HEAD~1 HEAD | sed 's/^/    /'
  echo
  echo "### FixForgeAI log (last 30 lines)"
  echo '```'
  [[ -f "$log" ]] && tail -n 30 "$log"
  echo '```'
  if [[ "${FIXFORGE_PLAN:-free}" == "free" ]]; then
    echo
    echo "_Free plan: 1 fix per run. FixForgeAI Pro fixes more per run and can finish TODOs and implement requirements files._"
  fi
} > "$body"

url="$(gh pr create --base "$base" --head "$branch" --title "fixforge: automatic ${FIXFORGE_CMD:-fix}" --body-file "$body")"
echo "Opened $url"
out "pr-url=$url"
