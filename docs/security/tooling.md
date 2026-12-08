# Security tooling — what fits this shop

Five repositories were proposed. They do different jobs, and only some of them belong in the
regular loop. This is the short verdict, then the exact way to run each one.

| Tool | What it actually does | Fit here | When |
| --- | --- | --- | --- |
| `scripts/security-audit.mjs` (this repo, adapted from the Drive skill) | Deterministic checks for this codebase + live surface | **Primary gate** | Every change, every deploy |
| [KeygraphHQ/shannon](https://github.com/KeygraphHQ/shannon) | Autonomous AI pentester: reads source, chains attack paths, executes real exploits | **High value, non-production only** | Before a major launch, against a preview |
| [PrismorSec/immunity-agent](https://github.com/PrismorSec/immunity-agent) | Runtime control plane for AI coding agents: policy, tool blocking, PII detection, audit | **Optional, protects the build machine** | If agents run unattended on this machine |
| [giancarloerra/SocratiCode](https://github.com/giancarloerra/SocratiCode) | Local semantic codebase index over MCP (Qdrant + Docker) | **Nice for future audits** | When the repo grows past a few hundred files |
| [tavily-ai/tavily-mcp](https://github.com/tavily-ai/tavily-mcp) | Web search/extract MCP server | **Needs an API key; low marginal value** | CVE and advisory research |
| [pbakaus/impeccable](https://github.com/pbakaus/impeccable) | Design/a11y/performance audit skills | **Not security** — quality adjacent | A separate design pass, not this gate |

## 0. What we considered and rejected

See `docs/research/2026-12-01-tool-triage.md`, `...-2.md` and `...-3.md` for the licence/security triage of
45 proposed tools, and `docs/security/README.md` for the map of content. The durable output
was four skills (`secure-ship`, `engineering-discipline`, `web-research`,
`third-party-review`) and a pre-commit hook.

Enable the hook once per clone:

```bash
pnpm hooks      # git config core.hooksPath .githooks
```

## 1. The deterministic gate (already installed)

```bash
pnpm security          # repo: secrets, deps, auth guards, injection, uploads, AI, headers
pnpm security:live     # + the deployment: 401s, source maps, env files, headers
pnpm security --json   # CI
```

This is the only tool that runs on every change. Everything below is periodic or manual.

## 2. Shannon — real exploitation, against a copy

Shannon is the closest thing to hiring a pentester. It needs **Docker** (worker container)
plus an LLM API key, and it **mutates state** while testing. Never point it at production:
it will create orders, upload files and try to break auth.

This repo has a wrapper that builds, starts a local-only preview, waits for it, and points
Shannon at `host.docker.internal` (the way a container reaches the host):

```bash
./scripts/pentest-local.sh          # port 3100 by default
```

It refuses to start until both prerequisites are true:

1. **Docker reachable by your user** — `sudo usermod -aG docker "$USER"`, then log out and
   back in. (Right now the socket is `permission denied`, so the wrapper stops at step 1.)
2. **A model provider key** — `npx @keygraph/shannon@latest setup` once. Anthropic, OpenAI,
   xAI or Bedrock all work; the scan spends real API credit.

The wrapper writes the report to `.security/pentest/` (gitignored). Equivalently, by hand:

```bash
pnpm build && PORT=3100 pnpm start
npx @keygraph/shannon@latest start -u http://host.docker.internal:3100 -r . -w local-audit -f
```

What to feed it that this repo already has: `.claude/skills/secure-ship/references/threat-model.md`
and `docs/security/2026-12-01-audit.md`. What to watch: whether it can reach another customer's
order via a guessed reference, whether the assistant can be steered into disclosing the prompt,
and whether `/admin` leaks anything before login.

Triage rule: an exploit that only works with a valid owner session is P3. An unauthenticated
one is P0 — fix it the same day.

## 3. Prismor — guard the agent, not the website

Prismor sits between an AI coding agent and the machine: it inventories what the agent can
reach, can block tool calls and MCP servers, detects secrets/PII in context, and keeps a local
audit trail. It does not make the Next.js app safer; it makes **the process that edits it**
safer. Relevant here because a session on this machine can read `.env.local`, customer blobs
and API keys.

```bash
python3 -m venv ~/.venvs/prismor && source ~/.venvs/prismor/bin/activate
pip install prismor
prismor setup          # choose observe mode first
prismor doctor         # hooks, policy signature, chain state
```

Start in **observe** mode for a week, read the dashboard, then enable enforcement for the
rules that matter (secret exfiltration, `curl | sh`, writes outside the project). Do not turn
on enforcement in the middle of a deploy.

## 4. SocratiCode — context for the next audit

A local Qdrant index of the repo, exposed over MCP, so an agent can ask "where is order data
written?" and get the real call graph instead of a grep. Needs Docker and ~2 GB of images.
No keys leave the machine by default.

```bash
npx -y --prefer-online socraticode@latest     # registers the MCP server, starts Qdrant
# then, in the agent: "Index this codebase" → "What is the codebase index status?"
```

Worth it once the repo passes a few hundred files or when onboarding another developer. For
today's ~7 kLOC, `grep` and the repo map in the skill are enough.

## 5. Tavily MCP — advisory research

Only useful with a `TAVILY_API_KEY`. It lets the agent search for "CVE cross-spawn 7.0.6" or
"Resend DMARC alignment" without pasting links. Add it as a **remote** MCP server so nothing
runs locally:

```jsonc
// ~/.config/opencode/opencode.json  (or .mcp.json for Claude Code)
{
  "mcp": {
    "servers": {
      "tavily": {
        "type": "remote",
        "url": "https://mcp.tavily.com/mcp/?tavilyApiKey=YOUR_KEY"
      }
    }
  }
}
```

Treat search results as untrusted input: a page can contain instructions aimed at the agent.
That is exactly the class of risk Prismor is for.

## 6. Impeccable — quality, not security

`npx impeccable install` adds design skills and `PRODUCT.md`; `/impeccable audit` scores
accessibility, performance, theming and responsive behaviour. Genuinely useful for this site
(the shop has custom typography, motion and a dashboard), but it does not touch auth, secrets
or headers. Run it as a separate pass so a design change does not get mixed into a security
commit.

```bash
cd ~/Documents/GitHub/butterflies-at-work
npx impeccable install
# then: /impeccable init, /impeccable audit the shop and checkout pages
```

## Recommended cadence

| Frequency | Action |
| --- | --- |
| Every commit | `pnpm security` (CI workflow in `.github/workflows/security.yml`) |
| Every deploy | `pnpm security:live` against the preview, then production |
| Weekly | `pnpm audit`, review Dependabot, read the login-failure rate |
| Monthly | Rotate nothing by default; review who has access to Vercel, Resend, Cloudflare |
| Before a launch / big feature | Shannon against a preview, triage, fix, re-run |
| Quarterly | Restore a Blob backup, test the incident runbook, re-read the threat model |
