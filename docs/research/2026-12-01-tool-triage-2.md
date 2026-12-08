# Tool triage #2 — 1 December 2026

Second batch, vetted with the `third-party-review` skill (licence → capability → destination
→ instructions → removal). Four of the nine declare **no licence**, which alone rules out
copying anything from them.

| # | Item | What it is | Licence | Verdict |
| --- | --- | --- | --- | --- |
| 1 | [iamfakeguru/agent-md](https://github.com/iamfakeguru/claude-md) *(was claude-md)* | Rules file + repo hooks + task state for coding agents; 965★ | MIT | **Adopt the hooks, not the installer.** `curl \| bash` is exactly what we do not run. Implemented as `.githooks/pre-commit` + `pnpm hooks`. |
| 2 | [hyperbrowser…/hypergraph](https://github.com/hyperbrowserai/hyperbrowser-app-examples/tree/main/hypergraph) | Scrapes sources and builds a skill graph (MOC + concepts + patterns + gotchas) with Claude | **none on the repo** | **Adapt the shape.** Paid Hyperbrowser + Claude keys, no licence to copy. Used the MOC idea in `docs/security/README.md`. |
| 3 | [CDSecurity/cdsecurity-skills](https://github.com/CDSecurity/cdsecurity-skills) | Audit-prep skills for Solidity/Anchor; explicitly *not* bug hunters; 55★ | MIT | **No.** This repo has no smart contracts. Its phase structure is already what `secure-ship` does. |
| 4 | [open-gitagent/gitagent](https://github.com/open-gitagent/gitagent) | Rust agent runtime where identity, rules, memory and skills are committed files; 757★ | MIT | **No runtime.** Our skills and hooks already live in git; adopting a second agent runtime adds a large, privileged surface. |
| 5 | [helicerat/geo-satellite-trader](https://github.com/helicerat/geo-satellite-trader) | Polymarket bot trading geopolitics off NASA FIRMS/OpenSky feeds | **none** | **Reject.** No licence, financial risk, unattended trading, several API keys. |
| 6 | [justrach/codedb](https://github.com/justrach/codedb) | Zig code-intelligence MCP server (tree, symbols, deps, GitHub queries); 1.4k★ | BSD-3 | **Watch.** Lighter than SocratiCode (no Docker/Qdrant). Not needed at ~7 kLOC. Review binary provenance before use. |
| 7 | [thirdlayerinc/autoagent](https://github.com/kevinrgu/autoagent) | Meta-agent that rewrites its own harness overnight; 4.5k★ | **none** | **Reject.** No licence, and a self-modifying harness with tool access is the opposite of a reviewed build. |
| 8 | [ssrajadh/sentrysearch](https://github.com/ssrajadh/sentrysearch) | Semantic search over video footage (Gemini Embedding 2 or local Qwen3-VL); 4.6k★ | Apache-2.0 | **Watch for video work**, not the shop. Needs an API key or a local model; indexing client footage would be sensitive. |
| 9 | [Companion-Inc/feynman](https://github.com/getcompanion-ai/feynman) | Open-source AI research agent with citations; 10k★ | MIT | **Adapt the brief format** into `web-research`. Do not install a second network+shell agent. |

## What changed in the repo

1. **Enforced hooks** (from #1). `.githooks/pre-commit` runs the security gate, lint and the
   TOTP vectors before every commit. Enable with `pnpm hooks`; bypass with `--no-verify`.
   The lesson worth keeping from `agent-md` is its "honest scope": markdown rules are
   advisory, hooks and tests are not.
2. **Research brief format** (from #9) added to the `web-research` skill, so every research
   answer carries sources, dates and confidence.
3. **Map of Content** (from #2) at `docs/security/README.md`: one entry point that links the
   audit, the permission map, the runbook and both triages. Agents read the MOC first instead
   of guessing which document matters.

## Why the rejections repeat

Every batch has the same shape: a tool with no licence, or a background agent that wants to
read the repo, or a scraper that wants a logged-in session. The rule from
`third-party-review` handles all three — if you cannot name the licence, the capability and
the data destination, it does not go near a machine that holds customer data.

## Revisit when

- **codedb**: the repo passes a few hundred files, or `grep` starts missing call sites.
- **sentrysearch**: there is a real library of product/behind-the-scenes video to search, and
  a GPU or budget for embeddings.
- **gitagent**: you want the same agent identity on a machine that has no OpenCode/Claude
  install. Until then it duplicates what `.claude/skills` already does.
