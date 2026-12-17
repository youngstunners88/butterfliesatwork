# Payments, the QR code, and keeping secrets safe

Everything in this file is about money and passwords. Read it once, then keep it.

---

## 1. One command

```bash
pnpm secrets
```

That's it. It asks for your banking details and a dashboard password, then writes them to
`.env.local` — a file only your user account can read (`chmod 600`) and which git refuses to
add to the repo (`/.env*` is in `.gitignore`).

What it does and does not do:

| It does | It does not |
|---|---|
| Store the password as a one-way scrypt hash | Store the password itself, anywhere |
| Generate a random 32-byte session signing secret | Print any secret back to the screen |
| Write the bank details the pay page must show a customer | Put anything in the code, the build, or git |
| Quote every value so `.env` parsing can't corrupt it | Send anything over the network (unless you pass `--push`) |

Useful flags:

```bash
pnpm secrets --show     # which secrets are set (never the values)
pnpm secrets --force    # change an existing value
pnpm secrets --push     # also set them on Netlify, encrypted, ready for production
```

`--push` sends each value to `netlify env:set` **on stdin**, so it never appears in your shell
history or in a process listing.

> **Restart the dev server after running it.** Next.js reads `.env.local` once at boot.

---

## 2. What each secret is for

| Variable | What it is | Shown to customers? |
|---|---|---|
| `BAW_BANK_ACCOUNT_NAME` | Account holder, exactly as the bank has it | Yes, on their own pay page |
| `BAW_BANK_NAME` | Bank name | Yes |
| `BAW_BANK_ACCOUNT_NUMBER` | Account number | Yes |
| `BAW_BANK_BRANCH_CODE` | Branch code | Yes |
| `BAW_BANK_ACCOUNT_TYPE` | Savings / Cheque / Transmission | Yes |
| `BAW_PAYSHAP_ID` | Optional PayShap ID, shown as "or pay to PayShap" | Yes |
| `ADMIN_PASSWORD_HASH` | `scrypt:<salt>:<hash>` of your dashboard password | No |
| `ADMIN_SESSION_SECRET` | Signs the admin cookie | No |
| `RESEND_API_KEY` | Email delivery (order receipts) | No |
| `OWNER_EMAIL` | Where order notifications land | No |
| `FROM_EMAIL` | Sender on your verified domain | No |

The bank details are the one exception to "never stored": a customer cannot pay you without
seeing them. They are read on the server at request time and rendered only on that customer's
own pay page — never in a client bundle, never on the catalogue, never in search results
(`/pay/*` is `noindex`).

If the bank variables are missing, the site does **not** break: the pay page swaps to
"message us on WhatsApp and we'll send the details", so an order is never lost.

---

## 3. How a customer pays

1. They build a basket and check out.
2. An order is created with a `BAW-` reference. Use it as the bank transfer reference.
3. They land on their private payment link. The receipt email includes the same link. While the order is payable, the page shows:
   - the amount due (subtotal; courier is quoted separately),
   - your account name, bank, account number, branch code, account type,
   - **Copy** buttons next to every field,
   - a **QR code**,
   - a **proof-of-payment upload**.
4. The QR encodes the URL of that same pay page. Scanning it with a phone camera opens the
   page on their phone, where the copy buttons put the details straight into their banking app.
   This is honest: it is not a card transaction, and no third party is involved.
5. They upload a JPG, PNG or WebP screenshot, or a PDF, up to 6 MB. You can download it from the order in the dashboard.
6. You check your bank statement, then set the order to **Paid**. They see it immediately on
   their pay page. Paid and cancelled pages don’t offer banking details or uploads.

A reference-only link opens tracking. For older orders, matching the reference and email from the receipt sends a private payment link to that address. The owner can copy a private link from the dashboard.

### Upgrading the QR to real card/app payments later

The pay page is provider-agnostic. When you open a merchant account:

- **SnapScan / Yoco / Zapper**: put the merchant QR image at `public/images/brand/merchant-qr.png`
  and set `BAW_MERCHANT_QR=/images/brand/merchant-qr.png`. The pay page shows it alongside the EFT
  details.
- **PayFast / Ozow / Peach**: they give you a checkout URL per transaction. Add a `provider`
  branch in `app/pay/[ref]/page.tsx` that renders their button instead of the EFT block, and a
  webhook route to flip the order to `paid`.

Nothing else in the site has to change: orders, the dashboard and the emails all stay the same.

---

## 4. The owner dashboard

- `/admin` — set your password with `pnpm secrets`. Use the password and the code sent to the owner inbox to sign in. `/office` is a shortcut to the same form.
- Sessions last 12 hours and are signed with `ADMIN_SESSION_SECRET`. The cookie is
  `httpOnly`, `SameSite=Lax`, and `Secure` in production.
- Passwords are compared with `crypto.timingSafeEqual`, and a wrong attempt sleeps 600 ms.
- Every order shows the customer's contact details, delivery address, items, courier quote,
  proof of payment, and a full status history you can add notes to.
- **Export CSV** gives you every order with SKUs and totals for your bookkeeping.
- Proof-of-payment images are only served to a signed-in owner (`401` otherwise).

### Order statuses

`New → Awaiting payment → Paid → Being made → Shipped → Delivered` (or `Cancelled`).
Changing the status is what updates the customer's pay page, so it's worth keeping current.

---

## 5. Where orders live

- **Production (Vercel):** Private Vercel Blob. The store holds orders and proofs across deploys. The legacy adapter supports Netlify Blobs.
- **Local development:** plain JSON files under `.data/orders/`. Safe to delete.

Neither is in git. Back up by exporting the CSV from `/admin` now and then.

---

## 6. If something goes wrong

**I typed my bank details wrong.** Run `pnpm secrets --force`, then `--push` if you're live.

**I forgot the dashboard password.** There is no reset link by design (there is no email
account tied to it). Run `pnpm secrets --force` and set a new one.

**A secret leaked** (pasted in a chat, committed, screenshotted):

1. `pnpm secrets --force` → new password, new session secret. That signs out every existing
   admin session immediately.
2. If the bank account number leaked, call the bank. A visible account number is not enough to
   take money out, but it is enough to send you a fake "proof of payment".
3. `netlify env:unset KEY` then `pnpm secrets --push` to replace it in production.
4. If a key reached git: `git rm --cached .env.local`, rotate the key, and consider the old one
   burned. Deleting a commit is not enough — assume it is public.

**Someone is placing junk orders.** The checkout has a honeypot field and a per-IP throttle.
If it persists, the cheapest fix is a Cloudflare Turnstile key on the checkout form.

---

## 7. POPIA, in one paragraph

You are collecting names, phone numbers, emails and delivery addresses. That is personal
information under POPIA. Tell people why (to fulfil and deliver their order), keep it only as
long as you need it, don't sell it, and delete an order's details on request. The marketing
checkbox is unticked by default and the CSV records who opted in, so you can honour it.
The privacy page at `/privacy` already covers the basics — check it still matches how you
actually work.

---

## 8. Editing the website from the dashboard

Everything the owner changes lives in **`/admin/content`**, not in code:

| Page | What it edits |
|---|---|
| `/admin/content` | Every piece, with prices, stock and photo counts |
| `/admin/content/product/<slug>` | One piece: name, price, "price on request", options, making time, ribbon, available/featured, photos |
| `/admin/content/settings` | WhatsApp, email, address, opening hours, service-area wording, reply promise, socials |
| `/admin/content/home` | Headline, sub, section intros, the three ordering steps, which pieces are featured |
| `/admin/content/gallery` | Which gallery photos have consent on file |

Saving writes an override to Netlify Blobs and the site reads it on the next request — no
rebuild, no deploy, live in about a second. `export const dynamic = "force-dynamic"` on the
public layout is what makes that possible; do not remove it or edits will go stale.

- Overrides **replace** a whole document. If an override ever fails validation, the shipped
  `content/*.json` is used instead and the problem is logged — a bad edit can never break the shop.
- "Reset this piece to the last published version" deletes the override.
- Uploaded photos go to blob storage and are served from `/api/media/...`; the `imagePath`
  schema accepts both that and `/images/...`.
- To wipe every owner edit at once: `netlify` → Blobs → delete `content/overrides.json`.

---

## 9. Hosting on Vercel (current)

The site is deployed on **Vercel** at <https://butterfliesatwork.vercel.app> (noindex until you add a domain).

| Piece | Where it lives |
|---|---|
| Orders, owner edits, analytics, reviews | **Vercel Blob**, private store `baw-store`. Auto-injected as `BLOB_READ_WRITE_TOKEN` |
| Secrets (bank details, admin hash, session secret) | Vercel project environment variables |
| Images | `public/` for shipped photos, Blob for anything uploaded in `/admin` |

`lib/orders/store.ts` picks the driver at runtime: Vercel Blob when `BLOB_READ_WRITE_TOKEN` exists,
Netlify Blobs on the old host, plain files under `.data/` locally. Nothing else in the app cares.

```bash
pnpm secrets --push     # detects Vercel from .vercel/ and writes the env vars
npx vercel@latest deploy --prod
```

Vercel applies new environment values on the next deploy, so always deploy after pushing secrets.

**Node version** is pinned to 22.x in both `package.json` (`engines`) and the project settings;
the project originally defaulted to 26.x, which Next 15 does not support.

**Framework preset must be `nextjs`.** It was empty when the project was created, which made every
route 404 even though the build succeeded. If that ever happens again:
`vercel api /v9/projects/butterfliesatwork -X PATCH -f framework=nextjs`.
