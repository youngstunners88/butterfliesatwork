# DNS change plan — butterfliesatwork.co.za

What to change, in order, with the exact records and the checks after each step. The code
side is already prepared: `NEXT_PUBLIC_CANONICAL_HOST` (middleware 308) and a dynamic
`security.txt` that follows `NEXT_PUBLIC_SITE_URL`.

> **Read this before touching nameservers.** If you move the domain to Vercel DNS, you must
> recreate the **MX, SPF, DKIM and DMARC** records in Vercel's DNS panel. Nameserver changes
> do not carry records with them. Moving NS and forgetting MX breaks the shop's email.

## Current state (2 Dec 2026)

| Record | Value | Problem |
| --- | --- | --- |
| `A @` | `129.232.173.10` | shared Apache host, `Index of /`, no headers |
| `A/CNAME cpanel` | same host | live cPanel login |
| `A/CNAME whm` | same host | live **WHM** login, port 2087 |
| `A webmail` | same host | live Webmail login |
| `A ftp` | same host | autoindex |
| `MX` | `mx1/2/3.rdsa-mail.com` | mail — keep |
| `TXT @` | `v=spf1 ip4:129.232.173.10 +a +mx ~all` | soft fail, no Resend |
| `TXT _dmarc` | `p=reject; sp=reject` | good, but Resend DKIM missing |
| `NS` | `ns1/ns2.registerdomain.net.za` | registrar |

## Step 1 — remove the control-plane names (do this first)

At the registrar's DNS panel, **delete** these records entirely:

```
cpanel   A/CNAME   129.232.173.10
whm      A/CNAME   129.232.173.10
webmail  A         129.232.173.10
ftp      A         129.232.173.10
```

Keep `mail` and `smtp` only if the owner's mail client is configured with those exact names.
They still serve the Apache index, so ask the host to disable `Options -Indexes` for them.

Then ask the host (registerdomain / your reseller) to:

- restrict cPanel/WHM (ports 2083/2087) to the owner's IP or a VPN;
- enable 2FA on the cPanel/WHM account;
- confirm cPanel/WHM auto-updates are on.

Verify:

```bash
pnpm domain:recon butterfliesatwork.co.za
# SUB-02 and SUB-04 must turn green; 2083/2087/2096 must be closed or filtered.
```

## Step 2 — point the web at Vercel

Add the domain in Vercel → Project → Settings → Domains:

```
butterfliesatwork.co.za
www.butterfliesatwork.co.za
```

Then choose **one** of these:

### Option A — keep DNS at the registrar (less risky for mail)

```
A      @     76.76.21.21
CNAME  www   cname.vercel-dns.com
```

Leave MX/SPF/DMARC exactly as they are. Vercel issues the certificate and redirects
`www` → apex (or the reverse, as configured in the project).

### Option B — move nameservers to Vercel

Change `NS` at the registrar to Vercel's nameservers, then **recreate in Vercel DNS**:

```
MX     @     mx1.rdsa-mail.com   10
MX     @     mx2.rdsa-mail.com   20
MX     @     mx3.rdsa-mail.com   30
TXT    @     "v=spf1 ip4:129.232.173.10 +a +mx ~all"
TXT    _dmarc "v=DMARC1;p=reject;sp=reject;adkim=r;aspf=r"
```

Do not skip the MX records. Check mail immediately after propagation with a test send.

## Step 3 — Resend (required for order email to deliver)

In Resend → Domains → `butterfliesatwork.co.za`, copy the four records it shows. They are
currently **all failed**:

| Type | Name (example) | Value |
| --- | --- | --- |
| TXT | `resend._domainkey` | the DKIM public key Resend gives you |
| MX | `send` | `feedback-smtp.<region>.amazonses.com` (priority 10) |
| TXT | `send` | `v=spf1 include:amazonses.com ~all` |
| CNAME | `rsend` | the Resend return-path target |

Wait for **Verified**, then:

```bash
pnpm email:status     # must say verified
```

Send a test order to a Gmail and an Outlook address. Check `FROM_EMAIL` is
`Butterflies @ Work <orders@butterfliesatwork.co.za>`.

## Step 4 — tighten SPF and add CAA

Only after Resend verifies (it uses the `send.` subdomain, so the apex SPF can stay as is):

```
TXT  @  "v=spf1 ip4:129.232.173.10 +a +mx -all"
CAA  @  0 issue "letsencrypt.org"
CAA  @  0 iodef "mailto:info@butterfliesatwork.co.za"
```

## Step 5 — switch the app's canonical host

In Vercel → Environment Variables (Production):

```
NEXT_PUBLIC_SITE_URL=https://butterfliesatwork.co.za
NEXT_PUBLIC_CANONICAL_HOST=butterfliesatwork.co.za
NEXT_PUBLIC_NOINDEX=0
```

Redeploy. The middleware now 308s `www.` and `*.vercel.app` to the apex, and `security.txt`,
the sitemap and pay-page QR codes follow the new domain.

## Step 6 — verify

```bash
pnpm domain:recon butterfliesatwork.co.za
pnpm security:live                      # after the deploy
curl -sI https://butterfliesatwork.co.za | head -20
curl -s  https://butterfliesatwork.co.za/.well-known/security.txt
```

Expected: `SUB-02`, `SUB-04`, `WEB-01`, `WEB-03`, `MAIL-05` green; `www` 308 → apex;
`security.txt` canonical on `.co.za`.

## If the Apache host must stay for web

Then at minimum, in its vhost:

```apache
Options -Indexes
Header always set Strict-Transport-Security "max-age=63072000; includeSubDomains; preload"
Header always set X-Content-Type-Options "nosniff"
Header always set X-Frame-Options "DENY"
Header always set Referrer-Policy "strict-origin-when-cross-origin"
Header always set Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=()"

<VirtualHost *:80>
  ServerName butterfliesatwork.co.za
  Redirect permanent / https://butterfliesatwork.co.za/
</VirtualHost>

# And a permanent redirect of the old web root to the shop:
Redirect permanent / https://butterfliesatwork.vercel.app/
```

This is a stopgap. The panel exposure is fixed by Step 1 regardless.
