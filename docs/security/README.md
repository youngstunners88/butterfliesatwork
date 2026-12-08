# Security — map of content

Read this first, then follow the link you need. The structure (MOC → specific notes) is
adapted from the HyperGraph idea: an agent should not have to guess which document matters.

## Start here

| If you are… | Read |
| --- | --- |
| Shipping a change | `SECURITY.md` → run `pnpm security` |
| New to the repo | `SECURITY.md` "What is already in place", then this page |
| Auditing permissions | [permissions-and-data-flows.md](permissions-and-data-flows.md) |
| Responding to an incident | `../.claude/skills/secure-ship/references/runbook.md` |
| Choosing a tool | [tooling.md](tooling.md), then the triages below |
| Reviewing the last audit | [2026-12-01-audit.md](2026-12-01-audit.md) |
| Attacking the site on purpose | [2026-12-01-redteam.md](2026-12-01-redteam.md) → `pnpm redteam`, `pnpm redteam:browser` |
| Auditing the domain | [2026-12-01-domain-recon.md](2026-12-01-domain-recon.md) → `pnpm domain:recon <domain>` |
| Backing up or deleting data | [backup-and-retention.md](backup-and-retention.md) → `pnpm store:backup` / `pnpm store:delete` |
| Seeing what is left to fix | [status.md](status.md) |
| Running the whole thing repeatedly | [gauntlet.md](gauntlet.md) → `pnpm gauntlet` |
| Changing DNS / moving the domain | [dns-change-plan.md](dns-change-plan.md) |

## Concepts

- **The gate** — `scripts/security-audit.mjs`: 45 repo checks, plus 8 live probes with
  `--live`. Exit 1 on critical/high. Runs in CI and in the pre-commit hook.
- **The threat model** — `.claude/skills/secure-ship/references/threat-model.md`: assets,
  actors, trust boundaries, ranked risks.
- **Trust boundaries** — browser → Vercel edge → Next server → private Blob, plus outbound
  Resend and model providers. Nothing from the browser is trusted twice.
- **Owner data** — orders, leads, proofs, content overrides. Private blobs, authenticated
  routes, no public URLs.

## Patterns that work here

- Authorise in the server action, not in the component.
- Validate with zod, then re-derive prices/status from `content/` and the order record.
- Sniff uploads by magic bytes; derive the extension from the sniff.
- Put headers in `next.config.ts`, not in a page.
- Bound every public endpoint with a durable rate limit before doing work.
- Log the event, never the credential or the full PII record.

## Gotchas (each one has bitten a real project)

- **Markdown rules are advisory.** A hook or a test is enforcement. That is why
  `.githooks/pre-commit` exists.
- **Server actions are public endpoints.** A `"use server"` export can be called by anyone
  who can reach the site.
- **`NEXT_PUBLIC_*` is compiled into the browser.** It is not a secret, ever.
- **A reference is a password.** `/pay/[ref]` is protected by the reference alone; do not
  log it or put it in analytics.
- **Preview deployments are public URLs.** They send `noindex` now, but do not put live
  customer data in them.
- **`pnpm audit` is not the whole supply chain.** No licence, a postinstall script, or a
  brand-new maintainer are all risks the CVE feed will never show.
- **A scraper is an SSRF and a prompt-injection channel.** Never point one at `/admin`, a
  private IP, or a logged-in session.

## Decisions

- [2026-12-01-audit.md](2026-12-01-audit.md) — first audit, fixes, two DNS-level issues.
- [2026-12-01-tool-triage.md](../research/2026-12-01-tool-triage.md) — first batch of tools.
- [2026-12-01-tool-triage-2.md](../research/2026-12-01-tool-triage-2.md) — second batch.
- [2026-12-01-tool-triage-3.md](../research/2026-12-01-tool-triage-3.md) — third batch.
- [2026-12-01-redteam.md](2026-12-01-redteam.md) — attack run: 34 checks, no exploit.
- [2026-12-01-domain-recon.md](2026-12-01-domain-recon.md) — brand domain: exposed WHM, no headers, DKIM missing.
- [dns-change-plan.md](dns-change-plan.md) — exact record changes for the domain move.
- [backup-and-retention.md](backup-and-retention.md) — RPO/RTO, restore drill, POPIA deletion.
- [gauntlet.md](gauntlet.md) — the loop: 3 rounds, TOTP alternating, extreme.
- [tooling.md](tooling.md) — Shannon, Prismor, SocratiCode, Tavily, impeccable.

## Skills

| Skill | Use it for |
| --- | --- |
| `secure-ship` | The pre-deploy gate, checklist, threat model, incident runbook |
| `engineering-discipline` | How to change code without over-engineering or collateral damage |
| `web-research` | Research safely; treat fetched text as hostile |
| `third-party-review` | Vet a skill/MCP/scraper/agent before installing it |
| `frontend-design` | Deliberate visual design (vendored, Apache-2.0) |
| `adversarial-testing` | Run attacks, read results, harden the next build |
| `domain-hardening` | Audit DNS, TLS, email auth, subdomains and panels |
| `systematic-debugging` | Root-cause tracing before patching (Superpowers, MIT) |
| `verification-before-completion` | Evidence before claims (Superpowers, MIT) |
