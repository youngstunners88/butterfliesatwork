# Updating your website: owner guide

## Sign in and edit the website

Use **Sign out** before leaving a shared device. Signing out ends that session only. If a device is lost, change your owner password from a trusted device to sign out everywhere. If you cannot sign in, contact your developer through your verified support channel.

Use your private owner sign-in bookmark. Check the domain before entering your password and follow the code prompt. Never share the bookmark, password or codes. Opening the dashboard while signed out can show a missing page. Return to the private bookmark. If you lose it, contact your developer through your usual verified channel.

After signing in, open [Edit your site](https://www.butterfliesatwork.co.za/admin/content). Choose a product, settings, home page or gallery. Changes go live when saved. Check the public page in a separate tab after each change. Use the testimonials section for reviews. Ask your developer about changes that have no matching field in the editor.

## Common jobs

**Change a price:** Products → click the product → change **Price** (numbers only, no "R") → Save.
Tick **Show as "From R…"** if the price can go up.

**Add a new product:** Products → **Add** → fill in name, section (Beaded or Custom), price, a one-line description → under **Photos** click **Add** and upload → describe the photo in the box below it (e.g. "Gold and blush beaded bracelet on a wrist") → Save.
The first photo is the main one. Drag the ⋮⋮ handle to reorder.

**Sold out?** Untick **Available to order**. The product stays visible, marked "Sold out".


**Add a gallery photo:** Gallery photos → **Add** → upload, write a short caption, choose the filter (Beaded / Custom / Nails / Events & Collabs) →
tick **"We have written consent…"** ONLY if everyone and everything identifiable in the photo agreed in writing. **Unticked photos never appear on the site.**

**Set your WhatsApp number (browser):** Contact & service areas → WhatsApp number → digits only, starting with 27 (e.g. 082 123 4567 becomes **27821234567**) → Save. The number is preferred because it lets each page prefill a relevant message ("I'm interested in the Bible Bookmark"). The **wa.me/message** link from your QR code stays as a fallback only while the number box is empty. A QR short link does not reveal the phone number, so it has to be typed in once.

**Change your opening hours:** Contact & service areas → Opening hours. Use 24-hour times (09:00, 13:00) or tick "Closed all day". Customers are only offered booking time slots that fit inside that day's hours, so if Saturday closes at 13:00, the afternoon slot disappears on Saturdays. Also update the "Booking hours" sentence so the wording matches.

**Show your street address:** only if it's a business address you're happy to make public. Contact & service areas → Street address. Leave it empty to show "Johannesburg South" only.


**Landscape photos** (wider than tall) are shown whole on product cards, on a soft blurred background, so nothing gets cut off. Portrait photos fill the card.

## Photo tips
- Daylight near a window, no flash, plain cream or white background, phone held level.
- Upload **JPG or PNG**. iPhone "HEIC" photos: set Camera → Formats → **Most Compatible**, or send them to your developer.
- Always fill in the photo description. It helps blind visitors and Google.

## If something goes wrong
The site checks every change before it goes live. If a change has a problem (e.g. "R150" typed in a price box), the update simply doesn't publish, and the current site stays online. Fix the field and save again, or message your developer the error text.

## Forms: where orders and bookings go
Order requests, custom requests, nail bookings and enquiries are **saved to your Inbox (`/admin/inbox`) first**, then emailed to the address under **Contact & service areas → Email**. If email is ever down, the request is still waiting for you in the Inbox. Customers are told:
- Orders: "not confirmed yet, no payment taken. We'll confirm the total and courier cost first."
- Bookings: "your slot is confirmed only once we reply on WhatsApp."
So **reply to every request on WhatsApp within 1 business day** (that's the promise on the site. Change the wording under "How fast you reply" if needed).

---

# Selling online (new)

## Your order dashboard

After signing in, open [Orders](https://www.butterfliesatwork.co.za/admin). Check the dashboard even if you receive no email. Review new orders here and requests in the Inbox.

Before marking an order paid, match the reference and full amount against cleared funds in your bank account. A payment proof alone is insufficient. If the details differ, pause fulfilment and verify through a known contact. Keep payment documents in the dashboard. Never forward them in support messages.

## What you see on the dashboard

- **Needs you** — orders placed but not paid or confirmed.
- **To make** — paid, not yet shipped.
- **Paid this month** — money that has cleared, for the current month.
- **All orders** — searchable by reference, name, phone, email or city.

Click any order to see:

- exactly what they ordered, with the colour/option they chose,
- their phone, email and full delivery address (with a WhatsApp button),
- a box to type a **courier quote** — the customer sees it on their pay page immediately,
- the **proof of payment** they uploaded,
- a status dropdown and a **notes** box only you can see,
- the full history of what changed and when.

**Export CSV** downloads every order for your bookkeeping.

## The order journey

1. Customer adds pieces to their basket and checks out.
2. They get an order number like **BAW-261129-A7F3K9** and land on a payment page with your bank
   details and a **QR code** they can scan to open the same page on their phone.
3. They pay by EFT using that number as the reference, then upload a screenshot.
4. You check your bank, then change the status to **Paid**.
5. Move it to **Being made → Shipped → Delivered** as you go. The customer sees each step.

## Keeping it honest

- Never ask for a card number, PIN or internet-banking password. The site never does either.
- The QR code opens **your own payment page** — it is not a card transaction. You'll see the
  money in your normal bank account, and you confirm it yourself.
- If you later open a SnapScan / Yoco / PayFast account, tell your developer: the pay page is
  built to swap over without changing anything else.

---

# The rest of your dashboard

## Inbox (`/admin/inbox`)

Every order request, custom request, nail booking and enquiry arrives here, newest first — even if the email
notification failed. Each card has call, WhatsApp, email and the full details. Press **Mark handled** when you've
replied, and **Delete** only for spam or tests. A gold banner on the Orders page tells you when new requests are waiting.

## Visitors (`/admin/analytics`)

How many people came, what they looked at, where they came from (Instagram, WhatsApp, straight to the site) and
whether they were on a phone. The bottom row shows where people drop off: if a lot reach the basket but not
checkout, check your courier wording.

It is counted on your own server. **No cookies**, no Google Analytics, no third-party script — so it needs no
consent banner, and it can't follow anyone around the internet. A visitor is a salted one-way hash of IP +
browser + the day, deleted at the end of that day. Do Not Track is honoured.

Numbers start from the day this was switched on. Nothing before that exists, and we don't invent it.

## Customers (`/admin/crm`)

Everyone who has actually ordered, grouped by email. You get lifetime value, how many times they came back,
their last order and whether they agreed to marketing. Open a customer to see their whole order history, add
notes ("prefers pink", "allergic to cheap hooks") and tags ("vip", "gift", "church") so you can find them later.

Nobody appears here who hasn't bought — it's built from real orders, not a mailing list you have to maintain.

## Pricing tools (`/admin/tools`)

- **What should I charge?** Beads + packaging + your hours at your own rate, plus overhead and the profit you
  want. It tells you the lowest honest price and what you actually keep.
- **Bulk & gifting quote** — per piece, quantity, discount, courier, deposit. Good for bridesmaids and church groups.
- **Break-even** — how many pieces cover your fixed costs this month.

Nothing is saved; it just does the sums.

## Connectors (`/admin/connectors`)

Every outside service in one place, each with a **Send a test** button so you find out here — not when a customer
is waiting.

- **Order emails** (Resend) — receipts to customers, alerts to you.
- **EFT payments** — shows which bank account is connected (masked) and whether it's set.
- **WhatsApp** — the link every button uses.
- **Accounting** — two CSVs: everything, or a bank-statement shape for your bookkeeper.
- **Google Sheets** — mirror every new order into a spreadsheet you own. Two-minute setup, instructions on the page.

## A note on editing

`/admin/content` is the real editor: prices, photos, wording, hours. Changes are live the moment you save, and
"Reset this piece to the last published version" puts it back.
