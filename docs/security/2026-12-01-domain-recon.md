# Domain recon — butterfliesatwork.co.za

Run: `node scripts/domain-recon.mjs butterfliesatwork.co.za --json .security/domain-recon.json`

Result: **11 pass · 5 fail · 3 warn**, four of them blocking. The application lives on
`butterfliesatwork.vercel.app`; the brand domain still points at a shared Apache host.

## Critical

### D-01 — A root-level hosting panel is exposed on a branded subdomain

```
cpanel.butterfliesatwork.co.za   200   <title>cPanel Login</title>
whm.butterfliesatwork.co.za      200   <title>WHM Login</title>
webmail.butterfliesatwork.co.za  200   <title>Webmail Login</title>

ports 2083, 2087, 2096            open
```

`whm.` is the server control panel, not a customer feature. It sets `whostmgr` cookies and
answers on 2087. Even with a strong password, this is a permanently reachable login surface
with a long CVE history, and a branded `whm.` name is exactly what a phishing campaign would
want.

**Fix:** remove the `cpanel`, `whm`, `webmail` (and `ftp`) DNS records at the registrar. If
the hosting account is still needed for mail, keep only what mail requires (`MX`, and
`mail.`/`smtp.` if the owner's mail client is configured with them). Ask the host to restrict
WHM/cPanel to the owner's IP or VPN and to enforce 2FA. If the owner has no reseller account,
the host still should not publish `whm.` on a customer domain.

### D-02 — The apex serves a directory index over plain HTTP

```
http://butterfliesatwork.co.za   200, Server: Apache, <title>Index of /</title>
```

No `Location:` redirect, no HSTS, no CSP, no `nosniff`, no frame denial. The same index is
served from `www`, `mail`, `smtp` and `ftp`. Anyone who types the domain sees an empty file
listing over HTTP on a host that also serves the control panels.

**Fix:** point the apex and `www` at Vercel (the planned move), which brings the redirect and
the headers already tested on the deployment. If the Apache host must remain for mail, set
`Options -Indexes`, add a `Redirect permanent / https://butterfliesatwork.vercel.app/` for
the web vhosts, and add the header set in `next.config.ts` to the Apache vhost.

## High

### D-03 — No security headers on the live brand domain

Missing: HSTS, CSP, `X-Content-Type-Options`, `X-Frame-Options`, Referrer-Policy,
Permissions-Policy. TLS itself is fine (1.0/1.1 off, 1.2/1.3 on), so this is a browser-side
gap, not a transport one.

### D-04 — Email: DMARC rejects, but Resend has no DKIM

```
SPF     v=spf1 ip4:129.232.173.10 +a +mx ~all
DMARC   v=DMARC1;p=reject;sp=reject;adkim=r;aspf=r
DKIM    default._domainkey … (the host's mail, not Resend)
Resend  resend._domainkey, send. MX/TXT, rsend. CNAME — all failed
```

The shop sends from `orders@butterfliesatwork.co.za` through Resend. Receivers are entitled to
reject it. Fix the four Resend records (or verify `mail.butterfliesatwork.co.za` and send from
there) until `pnpm email:status` says verified.

## Medium

- **SPF ends `~all`.** After confirming every sender, move to `-all`.
- **No CAA record.** Add `0 issue "letsencrypt.org"` (and any other CA actually used) so a
  mis-issued certificate cannot be obtained silently.
- **Autoindex on `www`, `mail`, `smtp`, `ftp`.** `Options -Indexes`.

## Passing

- TLS 1.0/1.1 disabled; TLS 1.2/1.3 enabled.
- DMARC `p=reject` with `sp=reject` and relaxed alignment.
- SPF published; MX present.
- HTTPS answers on the apex.
- No wildcard DNS (random names return NXDOMAIN), so the inventory above is the real list.

## Fix order

1. Remove the `cpanel`, `whm`, `webmail`, `ftp` records; restrict the panels at the host.
2. Point apex + `www` at Vercel.
3. Add the Resend DNS records; re-run `pnpm email:status`.
4. Add CAA; tighten SPF to `-all`.
5. Re-run `pnpm domain:recon` and attach the JSON.

Until step 1, the domain is the weakest part of the estate — not the Next.js app.
