# Updating your website: owner guide

You can change prices, photos, products, nail services, gallery pictures and page text yourself. You never need to touch code.

## Where to edit
Open **yourwebsite.co.za/keystatic** (for now, while testing: `http://localhost:3000/keystatic`).
The menu on the left has:

| Menu | What you change there |
|---|---|
| **Products (beaded + custom)** | Every bracelet, anklet, tumbler and custom piece: name, price, photos, sizes |
| **Nail services & prices** | Your nail menu: name, price, how long it takes, photo |
| **Gallery photos** | The "Our Work" page |
| **Contact & service areas** | WhatsApp number or link, email, street address (optional), opening hours, Johannesburg/courier wording, time slots |
| **Home page** | Big headline, hero photo, which products/services are featured |
| **About page** | Your story and the one-line founders mention |
| **Testimonials** | Kind words from customers (the section stays hidden until you add one) |

After every change, press **Save** (top right). The live site updates in about 1 to 2 minutes.

## Common jobs

**Change a price:** Products → click the product → change **Price** (numbers only, no "R") → Save.
Tick **Show as "From R…"** if the price can go up.

**Add a new product:** Products → **Add** → fill in name, section (Beaded or Custom), price, a one-line description → under **Photos** click **Add** and upload → describe the photo in the box below it (e.g. "Gold and blush beaded bracelet on a wrist") → Save.
The first photo is the main one. Drag the ⋮⋮ handle to reorder.

**Sold out?** Untick **Available to order**. The product stays visible, marked "Sold out".

**Change a nail price or add a service:** Nail services & prices → click the service → change it → **Done** → Save.

**Add a gallery photo:** Gallery photos → **Add** → upload, write a short caption, choose the filter (Beaded / Custom / Nails / Events & Collabs) →
tick **"We have written consent…"** ONLY if everyone and everything identifiable in the photo agreed in writing. **Unticked photos never appear on the site.**

**Change your WhatsApp number:** Contact & service areas → WhatsApp number → digits only, starting with 27 (e.g. 0821234567 becomes **27821234567**) → untick "still missing or a placeholder" → Save. While the **WhatsApp link** box is filled in, every WhatsApp button uses that link (the one in your QR code) instead of the number.

**Change your opening hours:** Contact & service areas → Opening hours. Use 24-hour times (09:00, 13:00) or tick "Closed all day". Customers are only offered booking time slots that fit inside that day's hours, so if Saturday closes at 13:00, the afternoon slot disappears on Saturdays. Also update the "Booking hours" sentence so the wording matches.

**Show your street address:** only if it's a business address you're happy to make public. Contact & service areas → Street address. Leave it empty to show "Johannesburg South" only.

**Confirm a nail price:** Nail services & prices → open the service → set the price → tick **Price is confirmed** → Save. Until it's ticked, the site shows "Price on request" instead of a number.

**Landscape photos** (wider than tall) are shown whole on product cards, on a soft blurred background, so nothing gets cut off. Portrait photos fill the card.

## Photo tips
- Daylight near a window, no flash, plain cream or white background, phone held level.
- Upload **JPG or PNG**. iPhone "HEIC" photos: set Camera → Formats → **Most Compatible**, or send them to your developer.
- Always fill in the photo description. It helps blind visitors and Google.

## If something goes wrong
The site checks every change before it goes live. If a change has a problem (e.g. "R150" typed in a price box), the update simply doesn't publish, and the current site stays online. Fix the field and save again, or message your developer the error text.

## Forms: where orders and bookings go
Order requests, custom requests, nail bookings and enquiries are emailed to the address under **Contact & service areas → Email**. Customers are told:
- Orders: "not confirmed yet, no payment taken. We'll confirm the total and courier cost first."
- Bookings: "your slot is confirmed only once we reply on WhatsApp."
So **reply to every request on WhatsApp within 1 business day** (that's the promise on the site. Change the wording under "How fast you reply" if needed).

---

# Selling online (new)

## Your order dashboard

Go to **yourwebsite.co.za/admin** and sign in with the password you set up.

The first time, on the computer that has the project folder, run:

```bash
pnpm secrets
```

It asks for your banking details and a password (10+ characters), and stores them safely.
It never prints them back, and the password is only ever stored as a one-way hash — nobody,
including your developer, can read it. See `docs/05-payments-and-secrets.md`.

Then, to put the same details on the live site:

```bash
pnpm secrets --push
```

**Until you do that, the pay page tells customers to WhatsApp you for banking details.** No
order is ever lost — it just isn't self-service yet.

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
2. They get an order number like **BAW-261129-A7F3** and land on a payment page with your bank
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
