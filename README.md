# FixForgeAI Auto-Fix CI

When your tests, lint or type checks fail, FixForgeAI uses AI to fix the code and opens a pull request with the fix. You review and merge.

Works with Node (Express, Next.js, NestJS, React, Vue), Laravel/PHP, Python, Go, Rust and more. It detects your test, lint and type-check commands automatically, and every fix is re-checked before the pull request is opened.

**You bring your own AI key** (Anthropic, OpenAI, Gemini, Groq or OpenRouter, several of which have free tiers). Your code goes only to the AI provider you choose.

## Plans

| | Free | Pro |
|---|---|---|
| Fix failing tests / lint / type checks | ✓ | ✓ |
| Fixes per run | 1 | up to `max-tasks` |
| Finish `TODO` / `FIXME` / stubs (`mode: todos`) | | ✓ |
| Implement `requirements/*.md` checklists (`mode: requirements`) | | ✓ |
| Everything in one run (`mode: run`) | | ✓ |

**Get Pro:** [buy a license key](https://YOUR-STORE.lemonsqueezy.com/buy/YOUR-PRODUCT) — monthly subscription, cancel any time.

## Quick start

1. Add your AI key as a repository secret, for example `ANTHROPIC_API_KEY` (Settings → Secrets and variables → Actions).
2. In Settings → Actions → General, enable **Allow GitHub Actions to create and approve pull requests**.
3. Add `.github/workflows/fixforge.yml`:

```yaml
name: FixForgeAI auto-fix
on:
  workflow_run:
    workflows: ["CI"]          # the name of your existing test workflow
    types: [completed]

permissions:
  contents: write
  pull-requests: write

jobs:
  fix:
    if: github.event.workflow_run.conclusion == 'failure'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          ref: ${{ github.event.workflow_run.head_branch }}

      # Install your project's dependencies so FixForgeAI can run your tests.
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - run: npm ci

      - uses: iftekharmahmudhimu-coder/fixforge-ai-action@v1
        with:
          anthropic-api-key: ${{ secrets.ANTHROPIC_API_KEY }}
          license-key: ${{ secrets.FIXFORGE_LICENSE_KEY }}   # optional, for Pro
```

For Laravel, install PHP and Composer instead of `npm ci` (see [`examples/laravel.yml`](examples/laravel.yml)). For a weekly run that finishes TODOs and requirements (Pro), see [`examples/scheduled.yml`](examples/scheduled.yml).

## Inputs

| Input | Default | Description |
|---|---|---|
| `license-key` | | FixForgeAI Pro license key. Empty = free plan |
| `mode` | `fix` | `fix`, `todos`, `requirements` or `run` (all). Free plan: `fix` only |
| `max-tasks` | `5` | Max tasks per run (Pro) |
| `provider` | auto | `anthropic`, `openai`, `openrouter`, `groq`, `gemini`, `deepseek` |
| `model` | fixforge default | Model id |
| `anthropic-api-key`, `openai-api-key`, `openrouter-api-key`, `groq-api-key`, `gemini-api-key` | | At least one is required |
| `github-token` | `github.token` | Token used to push the branch and open the pull request |
| `base-branch` | checked-out branch | Branch the pull request targets |
| `fixforge-version` | `0.3.0` | Version of the [fixforge-ai](https://www.npmjs.com/package/fixforge-ai) CLI |

## Outputs

`plan` (`free`/`pro`), `changed` (`true`/`false`), `pr-url`.

## Notes

- FixForgeAI only runs your project's own test, lint and build commands, plus the framework's standard tools. Any other command is refused.
- A fix that breaks a check that was passing before is rolled back and not included.
- Pull requests opened with the default `GITHUB_TOKEN` do not trigger other workflows. To run CI on FixForgeAI's pull requests automatically, pass a personal access token as `github-token`.
- Pro is checked online on each run. If the license server can't be reached, the run continues on the free plan and is never failed.

## License

MIT for this action's code. A Pro license key unlocks the Pro features of this action.
