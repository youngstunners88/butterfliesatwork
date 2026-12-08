# The gauntlet

A repeatable loop that attacks a fresh build until nothing fails. Every round gets its own
server process, so rate-limit state, sessions and memory cannot leak between rounds.

```bash
pnpm gauntlet                                   # 2 rounds, heavy profile
pnpm gauntlet --rounds 3 --include-extreme      # escalate
pnpm gauntlet --quick                           # skip load, keep functional tests
pnpm gauntlet --skip-build                      # reuse .next
```

## What a round is

| Step | What runs |
| --- | --- |
| build | once, at the start (`--skip-build` to reuse) |
| static gate | `scripts/security-audit.mjs` once |
| HTTP | `redteam.mjs`: auth, IDOR, traversal, CSRF, quota, bombs, headers |
| browser | `redteam-browser.mjs`: cart tampering, owner access, lookup, TOTP, brute force, prompt injection |
| heavy | `redteam-heavy.mjs --profile hard`: load, slowloris, body bombs, origin matrix, cache deception |
| extreme | one final `--profile extreme` run on its own server |

TOTP alternates: round 1 off, round 2 on, round 3 off. That exercises both the password-only
path and the password + authenticator path, including a wrong-code rejection.

## Latest run — 2 December 2026

```
round 1 (TOTP off)   http ✓   browser ✓   heavy ✓
round 2 (TOTP on)    http ✓   browser ✓   heavy ✓
round 3 (TOTP off)   http ✓   browser ✓   heavy ✓
extreme              ✓        (0 server 5xx)
static gate          ✓
```

No failing steps. The previous run failed one check and it was a real test bug: with TOTP on,
the login form's required code field blocked the brute-force submit, so no login attempt was
ever made. The test now supplies a wrong code, and the throttle trips after the expected
attempts.

## Reading a failure

- Logs and `report.json` are in `.security/gauntlet-<timestamp>/`.
- `round-N-<step>.log` is the suite output; `round-N-server.log` is the app's own log.
- A failure is either a real finding or a stale selector/assumption in the test. Fix the
  former in the app; fix the latter in the suite, then re-run the whole gauntlet — not just
  the failing step, because a change to one suite can mask another.

## What it still does not cover

- DNS, TLS, SPF/DKIM/DMARC and hosting panels — use `pnpm domain:recon <domain>`.
- AI spend under a real provider key.
- A second user role (there is only one).
- Production edge behaviour: the deployed site has Vercel's challenge, which the local
  build does not.

## Why loop it

One clean run proves the app passed once. Three rounds prove it passes after restarts, with
and without TOTP, after a heavy load, and under a fresh rate-limit budget. That is the
difference between "it worked on my machine" and "it survives the machine being kicked".
