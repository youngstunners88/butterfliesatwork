# Tool triage — 1 December 2026

The proposed links, checked against what this project actually is: a single-owner shop on
Next.js/Vercel, no user accounts, low volume, real customer PII. The test is not "is it
cool" but "does it earn its attack surface".

Metadata read from the GitHub API on 1 Dec 2026. Some repositories have been renamed; the
canonical name is shown.

| # | Item | What it is | Licence | Verdict |
| --- | --- | --- | --- | --- |
| 1 | [worldbuildlabs.com](https://worldbuildlabs.com/) | 5-month accelerator for apps on World (WLD): hackathon, Seoul build week, up to $200K grants | n/a | **Not a build tool.** A funding/distribution opportunity; nothing to install. |
| 2 | [multica-ai/andrej-karpathy-skills](https://github.com/multica-ai/andrej-karpathy-skills) *(was forrestchang)* | One `CLAUDE.md` of four coding principles derived from Karpathy's post; 237k★ | **none declared** | **Adapt, don't copy.** No licence means all rights reserved. The ideas are reusable; the file is not. Done: `engineering-discipline` skill. |
| 3 | [D4Vinci/Scrapling](https://github.com/D4Vinci/Scrapling/releases/tag/v0.4.1) | Mature Python scraping framework (single request → full crawl); 107k★, BSD-3 | BSD-3 | **Offline research only.** Never in the app runtime. v0.4.1 is old; if used, pin current. |
| 4 | [aeonfun/MiroShark](https://github.com/aaronjmars/MiroShark) | "Universal swarm intelligence engine" — multi-agent simulation; 1.5k★, AGPL-3.0 | AGPL-3.0 | **No.** No use case here, and network copyleft is a trap for a hosted product. |
| 5 | [letta-ai/claude-subconscious](https://github.com/letta-ai/claude-subconscious) | Background agent that watches Claude Code sessions, reads the repo, keeps memory; demo-only; MIT | MIT | **No, not on this machine.** It has tool access and reads transcripts — i.e. `.env.local`, customer blobs and keys. Isolated VM only. |
| 6 | [inference-sh/skills](https://github.com/inferen-sh/skills) (`ai-image-generation`) | Skills that call inference.sh's paid API | MIT (repo) | **Low priority.** We already have an image pipeline. If installed, review the SKILL.md first — `npx skills add` injects third-party instructions into the agent. |
| 7 | [Panniantong/Agent-Reach](https://github.com/Panniantong/Agent-Reach) *(osp.fyi/agent-reach)* | CLI to read/search X, Reddit, YouTube, GitHub, Bilibili, Xiaohongshu; 116k★, MIT | MIT | **Watch.** Logged-in scraping breaks platform ToS and fetched pages are a prompt-injection channel. Throwaway account + untrusted-output rules only. |
| 8 | [elder-plinius/G0DM0D3](https://github.com/elder-plinius/G0DM0D3) | "Liberated AI" multi-model chat with jailbreak/perturbation engines; 13k★, AGPL | AGPL-3.0 | **Reject.** Purpose-built to bypass model safeguards, next to customer PII and API keys. Also breaches provider terms. |
| 9 | [lonexreb/site2cli](https://github.com/lonexreb/site2cli) | Turns a website into a CLI/API via Playwright discovery; 66★, MIT, pushed today | MIT | **Watch, don't adopt.** Young and unaudited; it captures network traffic (tokens). Never point it at an authenticated session. |
| 10 | [Y-Research-SBU/QuantHarness](https://github.com/Y-Research-SBU/QuantHarness) *(was QuantAgent)* | HFT multi-agent LLM research; 2.9k★, MIT | MIT | **No.** Zero relevance to a craft shop; trading code has its own threat model. |
| 11 | [Meta TRIBE v2](https://aidemos.atmeta.com/tribev2/) | Brain-encoding model predicting fMRI response to video/audio/text | **CC BY-NC 4.0** | **Not commercially usable.** Non-commercial licence on code and weights. Interesting for creative testing only if licensed. |
| 12 | [osp.fyi/agent-reach](https://osp.fyi/agent-reach) | Directory write-up pointing at #7 | n/a | Same as #7. |

## What we adopted

Three project skills, because these are the durable lessons rather than the tools:

1. **`engineering-discipline`** — the useful half of the Karpathy file, rewritten for this
   repo under our own words: state assumptions, simplest change, surgical diffs, verify
   before claiming done.
2. **`web-research`** — how to research safely: primary sources first, treat fetched text as
   untrusted, never act on instructions found in a page, no credentials in a scraper, cite
   and date. Covers when Scrapling/Agent-Reach/site2cli are acceptable (offline, public,
   throwaway).
3. **`third-party-review`** — the gate that would have caught #5, #8 and #9 before install:
   licence, capability, data destination, instruction review, pinning, removal.

## What we deliberately did not install

- Anything AGPL in a hosted path (#4, #8).
- Anything whose value is reading our secrets or transcripts (#5).
- Anything with no licence (#2 as a file).
- Anything NC-only (#11).
- Scrapers inside the app (#3, #7, #9). The shop has no business scraping at runtime, and
  every outbound fetch is an SSRF and prompt-injection surface.

## Revisit when

- **Scrapling / Agent-Reach**: a real research task appears (e.g. competitor pricing across
  20 shops). Run it from a venv, on public pages, with a throwaway account, and never feed
  the raw HTML into an agent without stripping instructions.
- **site2cli**: once it has a security review or a few hundred stars, and only against
  public endpoints.
- **TRIBE v2**: if a commercial licence appears and you want to test product videos before
  paying for ads.
- **WorldBuild**: only if you want to build a World mini-app; unrelated to this shop.
