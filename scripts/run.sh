#!/usr/bin/env bash
# Runs the fixforge CLI with the plan decided by license.mjs.
set -uo pipefail

if [[ -z "${ANTHROPIC_API_KEY}${OPENAI_API_KEY}${OPENROUTER_API_KEY}${GROQ_API_KEY}${GEMINI_API_KEY}" ]]; then
  echo "::error::No AI API key given. Set one of anthropic-api-key, openai-api-key, openrouter-api-key, groq-api-key or gemini-api-key (store it as a repository secret)."
  exit 1
fi

args=("${FIXFORGE_CMD:-fix}" --limit "${FIXFORGE_LIMIT:-1}" --yes --no-setup)
[[ -n "${FIXFORGE_PROVIDER_IN}" ]] && args+=(--provider "${FIXFORGE_PROVIDER_IN}")
[[ -n "${FIXFORGE_MODEL_IN}" ]] && args+=(--model "${FIXFORGE_MODEL_IN}")

log="${RUNNER_TEMP:-/tmp}/fixforge.log"
echo "Running: fixforge ${args[*]}"
npx --yes "fixforge-ai@${FIXFORGE_VERSION}" "${args[@]}" 2>&1 | tee "$log"
status=${PIPESTATUS[0]}

if [[ -n "${GITHUB_STEP_SUMMARY:-}" ]]; then
  {
    echo "## FixForgeAI (${FIXFORGE_CMD}, max ${FIXFORGE_LIMIT} task(s))"
    echo '```'
    tail -n 40 "$log"
    echo '```'
  } >> "$GITHUB_STEP_SUMMARY"
fi
exit "$status"
