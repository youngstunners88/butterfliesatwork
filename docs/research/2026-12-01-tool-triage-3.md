# Tool triage #3 — 1 December 2026

Third batch. Same gate: licence → capability → data destination → instructions → removal.
GitHub's API rate-limited this machine mid-batch, so a few entries were checked from the raw
README and the repository page rather than the API.

Repeats from earlier batches are referenced, not re-argued.

## Skills and agent methodology

| Item | What it is | Licence | Verdict |
| --- | --- | --- | --- |
| [obra/superpowers](https://github.com/obra/superpowers) | A full development methodology as ~16 composable skills: TDD, systematic debugging, planning, code review, worktrees; 331k★ | MIT | **Adopt selectively.** The best skill library in this batch. Installing all of it changes how every session behaves, so take the pieces you need. Its `verification-before-completion` is the model for the "verify, then claim" rule already in `engineering-discipline`. |
| [anthropics/skills — frontend-design](https://github.com/anthropics/skills/tree/main/skills/frontend-design) | Official design guidance: aesthetic direction, typography, layout | Apache-2.0 | **Installed.** `.claude/skills/frontend-design/` with `LICENSE.txt` and provenance. |
| [anthropics/skills — skill-creator](https://github.com/anthropics/skills/tree/main/skills/skill-creator) | Build, test and iterate skills with evals | MIT-family | **Already available in this session.** Use it when a new skill is worth writing properly. |
| [muratcankoylan/Agent-Skills-for-Context-Engineering](https://github.com/muratcankoylan/Agent-Skills-for-Context-Engineering) | Context-window and harness engineering skills; 18k★ | MIT | **Watch.** Relevant when building multi-agent features (GM Game NPCs, long research loops), not for the shop. |
| [199-biotechnologies/claude-deep-research-skill](https://github.com/199-biotechnologies/claude-deep-research-skill) | 8-phase research pipeline with credibility scoring | **none** | **Reject as a copy.** No licence. Our `web-research` brief already covers the output shape. |
| [Graphify-Labs/graphify](https://github.com/safishamsi/graphify) | Codebase → queryable knowledge graph, HTML + GraphRAG JSON | Apache-2.0 | **Already installed** (`~/.claude/skills/graphify`). Run it on this repo when you want architecture answers instead of grep. |

## Agents, orchestration, automation

| Item | What it is | Licence | Verdict |
| --- | --- | --- | --- |
| [OpenMontage](https://github.com/calesthio/OpenMontage) | Agentic video production, 12 pipelines, 700+ skills; 84k★ | AGPL-3.0 | **Local content tool only.** Useful for GM Game / TikTok video, never embedded in a hosted product. |
| [camel-ai/owl](https://github.com/camel-ai/owl) | General multi-agent task automation; 20k★ | **none** | **Reject.** No licence, heavy runtime. |
| [n8n](https://github.com/n8n-io/n8n) | Visual workflow automation; 212k★ | Sustainable Use (not OSI) | **Reject for product integration.** License restricts hosting/resale, and the shop already has its own outbox and Sheets mirror. |
| [huginn](https://github.com/huginn/huginn) | Self-hosted monitoring agents; 50k★ | MIT | **Reject.** A Vercel health check plus the error webhook covers it with less surface. |
| [fastmcp](https://github.com/jlowin/fastmcp) | Pythonic MCP server/client framework; 28k★ | Apache-2.0 | **Future option.** If we ever expose a read-only orders MCP to the owner, this is the tool. Not now — it is another endpoint to secure. |
| [xmcp](https://github.com/xdevplatform/xmcp) | MCP server for the X API | **none** | **Reject.** No licence and a paid API with no use case here. |
| [feynman](https://github.com/getcompanion-ai/feynman) | Research agent | MIT | Covered in triage #2: adapt the brief, do not install. |
| [sentrysearch](https://github.com/ssrajadh/sentrysearch) | Semantic video search | Apache-2.0 | Covered in triage #2: watch for video work. |

## Models, inference, gateways

| Item | What it is | Licence | Verdict |
| --- | --- | --- | --- |
| [unsloth](https://github.com/unslothai/unsloth) | Fast local LLM/diffusion training and inference; 80k★ | Apache-2.0 | **Watch.** Needs a GPU. Only worth it if you fine-tune a model for product copy or photo tagging. |
| [Gemma 4 E2B Vision notebook](https://colab.research.google.com/github/unslothai/notebooks/blob/main/nb/Gemma4_(E2B)-Vision.ipynb) | Colab for vision fine-tuning | notebook | **Experiment only.** No production path from a Colab to this shop. |
| [Portkey gateway](https://github.com/Portkey-AI/gateway) | LLM gateway with guardrails; 13k★ | MIT | **Watch.** Vercel AI Gateway already fronts the assistant; a second proxy only adds a hop and another key. Revisit if you need PII guardrails on prompts. |
| [OmniRoute](https://github.com/diegosouzapw/OmniRoute) | "Free" AI gateway across 375 providers | MIT | **Reject for customer data.** Unvetted free providers, unpredictable routing, unclear terms. |
| [DSPy](https://github.com/stanfordnlp/dspy) | Program LLM pipelines instead of prompting; 39k★ | MIT | **Watch.** Could make Flutter's answers more reliable, but it is a framework for a feature that already works. |
| [TRELLIS.2](https://github.com/microsoft/TRELLIS.2) | 3D asset generation; 13k★ | MIT | **For GM Game, not the shop.** Needs a GPU; separate pipeline. |
| [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) | OCR for images/PDFs; 93k★ | Apache-2.0 | **Watch.** The one concrete shop idea: read the amount/reference off a payment proof. Too heavy for a Vercel function; would be an offline job. Not worth it while the owner confirms payments manually. |

## Scraping

| Item | What it is | Licence | Verdict |
| --- | --- | --- | --- |
| [Firecrawl](https://github.com/mendableai/firecrawl) | Web-to-markdown scraping infrastructure; 214k★ | AGPL-3.0 | **Reject in-app.** Paid API or AGPL self-host, plus SSRF/prompt-injection surface. `webfetch` and Scrapling cover research. |
| [Scrapling](https://github.com/D4Vinci/Scrapling) | Scraping framework | BSD-3 | Covered in triage #1: offline research only. |
| [SocratiCode](https://github.com/giancarloerra/SocratiCode) | Local code index over MCP | AGPL-3.0 | Covered in `docs/security/tooling.md`. Note the licence if it ever ships inside a product. |

## Design

| Item | Verdict |
| --- | --- |
| [impeccable](https://github.com/pbakaus/impeccable) | **Opt-in.** It installs its own skill set and `PRODUCT.md`; `frontend-design` already covers the reviewable part. If you want it, pin it: `npx impeccable@<version> install`, read what it writes, then run `/impeccable audit`. |

## The pattern across three batches

Out of ~45 links, **one** became a vendored skill (`frontend-design`), three skills were
written from the ideas, and one hook came from a tool we refused to install. Everything else
was rejected for one of four reasons: **no licence**, **AGPL in a hosted path**, **an agent
that reads secrets**, or **no use case**. That is a healthy ratio — most links are interesting
and irrelevant.

## What to run next

- `frontend-design` — invoke before the next visual change to the shop.
- `graphify` — index this repo once; it makes future architecture questions cheaper.
- `skill-creator` — use it if any of the three written skills needs an eval loop.
- `superpowers` — install the full plugin only if you want TDD/planning discipline on every
  session; otherwise the current `engineering-discipline` is the lighter equivalent.
