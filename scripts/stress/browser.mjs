#!/usr/bin/env node
/**
 * ST2 (offline) + ST3 (form-level abuse) + commerce regression, in real Chromium.
 * Uses puppeteer-core from the home dir (see ROUTER.md tooling notes) + /usr/bin/chromium.
 *
 *   node scripts/stress/browser.mjs [--base http://localhost:3000] [--json out.json]
 *
 * Requires the production server (pnpm start) so the service worker registers.
 * Storage must be the filesystem driver (run with BLOB_READ_WRITE_TOKEN= ) so leads land in
 * .data/leads and we can count them to prove an offline enquiry really delivered.
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
const require = createRequire("/home/kofibeatz/");
const puppeteer = require("puppeteer-core");

const args = process.argv.slice(2);
const flag = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const BASE = flag("base", "http://localhost:3000");
const JSON_OUT = flag("json", "");
const ROOT = process.cwd();
const LEADS = path.join(ROOT, ".data", "leads");
const leadCount = () => { try { return fs.readdirSync(LEADS).filter((f) => f.endsWith(".json")).length; } catch { return 0; } };

const checks = [];
const rec = (name, pass, detail = "") => { checks.push({ name, pass, detail }); console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/chromium",
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--user-agent=Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36"],
});

async function newPage() {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  const errors = [];
  const pageErrors = [];
  page.on("pageerror", (e) => { pageErrors.push(String(e)); errors.push(String(e)); });
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page._errors = errors;
  page._pageErrors = pageErrors; // uncaught JS exceptions = real crashes (resource load failures offline are expected noise)
  return page;
}
// puppeteer-core exposes CDP via page.createCDPSession()
async function cdp(page) { return page.createCDPSession(); }

try {
  /* ---------------- A. Commerce regression: valid checkout still reaches /pay ---------------- */
  {
    const page = await newPage();
    await page.goto(BASE + "/shop", { waitUntil: "networkidle2", timeout: 30000 });
    await page.goto(BASE + "/shop/cellphone-charm", { waitUntil: "networkidle2" });
    // click an "Add to basket" style button
    const clicked = await page.evaluate(() => {
      const btns = [...document.querySelectorAll("button")];
      const b = btns.find((x) => /add|basket|buy/i.test(x.textContent || ""));
      if (b) { b.click(); return b.textContent.trim(); }
      return null;
    });
    await sleep(600);
    await page.goto(BASE + "/checkout", { waitUntil: "networkidle2" });
    const hasForm = await page.$('input[name="email"]');
    rec("A1 checkout page renders with basket", !!hasForm, clicked ? `added via "${clicked}"` : "no add button found");
    if (hasForm) {
      await page.type('input[name="name"]', "Test Customer");
      await page.type('input[name="phone"]', "0821234567");
      await page.type('input[name="email"]', "test@example.com");
      await page.type('input[name="address"]', "12 Long Street");
      await page.type('input[name="city"]', "Johannesburg");
      await page.select('select[name="province"]', "Gauteng");
      await page.type('input[name="postalCode"]', "2000");
      const before = leadCount();
      await Promise.all([page.waitForNavigation({ waitUntil: "networkidle2", timeout: 30000 }).catch(() => {}), page.click('button[type="submit"]')]);
      await sleep(1200);
      const url = page.url();
      rec("A2 valid checkout → /pay/[ref]", /\/pay\/BAW-/.test(url), url.replace(BASE, ""));
      const payHasBank = await page.evaluate(() => /Account number|Branch code|WhatsApp/i.test(document.body.innerText));
      rec("A3 pay page renders", payHasBank, "");
    }
    rec("A4 no page errors during checkout", page._pageErrors.length === 0, page._pageErrors.slice(0, 2).join(" | "));
    await page.close();
  }

  /* ---------------- B. Form-level hostile input (online) ---------------- */
  {
    const page = await newPage();
    const xss = `"><img src=x onerror=alert(1)><script>alert(2)</script>`;
    await page.goto(BASE + "/about-contact", { waitUntil: "networkidle2" });
    const contactForm = await page.$('form textarea[name="message"]');
    rec("B1 contact form present", !!contactForm, "");
    if (contactForm) {
      await page.type('input[name="name"]', xss);
      await page.type('input[name="phone"]', "0821234567");
      await page.type('textarea[name="message"]', xss + " please reply about a custom piece");
      await page.click('form button[type="submit"]');
      await sleep(1500);
      const html = await page.content();
      const raw = html.includes("<img src=x onerror") || html.includes("<script>alert(2)");
      rec("B2 XSS payload not reflected raw", !raw, raw ? "RAW MARKUP" : "escaped");
      rec("B3 no 5xx / page error on hostile input", page._pageErrors.length === 0, page._pageErrors.slice(0,1).join(""));
    }
    // CRLF header injection in a valid order request name
    await page.goto(BASE + "/order", { waitUntil: "networkidle2" });
    const orderForm = await page.$('input[name="name"]');
    rec("B4 order form present", !!orderForm, "");
    await page.close();
  }

  /* ---------------- C+D. Offline: SW caching, cart, outbox queue + flush ---------------- */
  {
    const page = await newPage();
    const client = await cdp(page);
    await page.goto(BASE + "/", { waitUntil: "networkidle2", timeout: 30000 });
    // wait for the service worker to install + precache
    const swReady = await page.evaluate(async () => {
      if (!("serviceWorker" in navigator)) return "no-sw";
      const reg = await navigator.serviceWorker.ready;
      await new Promise((r) => setTimeout(r, 2500)); // let precache fetches settle
      return reg.active ? "active" : "no-active";
    });
    rec("D1 service worker registered", swReady === "active", swReady);

    // warm a few pages + put something in the basket
    for (const p of ["/shop", "/about-contact", "/cart"]) await page.goto(BASE + p, { waitUntil: "networkidle2" });
    await page.goto(BASE + "/shop/cellphone-charm", { waitUntil: "networkidle2" });
    await page.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /add|basket/i.test(x.textContent || "")); b && b.click(); });
    await sleep(500);
    const cartBefore = await page.evaluate(() => localStorage.getItem("baw.cart.v1"));
    rec("D2 basket stored in localStorage", !!cartBefore && cartBefore !== "[]", "");

    // ---- go fully offline ----
    await client.send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    await sleep(300);

    // cached catalogue still renders
    await page.goto(BASE + "/shop", { waitUntil: "domcontentloaded", timeout: 15000 }).catch(() => {});
    await sleep(800);
    const shopOffline = await page.evaluate(() => /shop|catalogue|pieces|bead/i.test(document.body.innerText) && document.querySelectorAll("a[href*='/shop/']").length > 0);
    rec("D3 cached /shop renders offline", shopOffline, "");

    // basket survives offline reload
    await page.goto(BASE + "/cart", { waitUntil: "domcontentloaded", timeout: 15000 }).catch(() => {});
    await sleep(800);
    const cartOffline = await page.evaluate(() => { const c = localStorage.getItem("baw.cart.v1"); return !!c && c !== "[]"; });
    rec("D4 basket intact offline", cartOffline, "");

    // uncached route → offline fallback page
    await page.goto(BASE + "/shop/bible-bookmark", { waitUntil: "domcontentloaded", timeout: 15000 }).catch(() => {});
    await sleep(800);
    const offlineFallback = await page.evaluate(() => /you.re offline|offline/i.test(document.body.innerText));
    rec("D5 uncached route shows offline fallback", offlineFallback, "");

    // submit an enquiry offline → queued, calm message, no crash
    await page.goto(BASE + "/about-contact", { waitUntil: "domcontentloaded", timeout: 15000 }).catch(() => {});
    await sleep(800);
    const leadsBefore = leadCount();
    const filled = await page.evaluate(() => {
      const set = (n, v) => { const el = document.querySelector(`[name="${n}"]`); if (el) { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); } };
      set("name", "Offline Tester"); set("phone", "0829998887"); set("message", "Sent while offline — please reply about a custom bead piece.");
      const sel = document.querySelector('select[name="topic"]'); if (sel) sel.value = "custom";
      return !!document.querySelector('[name="message"]');
    });
    if (filled) {
      await page.evaluate(() => { const f = document.querySelector("form"); const b = f && f.querySelector('button[type="submit"]'); b && b.click(); });
      await sleep(1200);
      const queuedMsg = await page.evaluate(() => /saved this on your device|offline/i.test(document.body.innerText));
      const outbox = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem("baw.outbox.v1") || "[]").length; } catch { return 0; } });
      rec("C1 offline submit shows saved message", queuedMsg, "");
      rec("C2 enquiry queued in outbox", outbox >= 1, `outbox=${outbox}`);
      rec("C3 no crash on offline submit", page._pageErrors.length === 0, page._pageErrors.slice(0, 2).join(" | ") || "no uncaught exceptions");
    } else {
      rec("C1 offline submit shows saved message", false, "contact form not found offline");
    }

    // ---- reconnect → outbox flushes, lead actually saved ----
    await client.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await sleep(4000);
    const outboxAfter = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem("baw.outbox.v1") || "[]").length; } catch { return 0; } });
    const leadsAfter = leadCount();
    rec("C4 outbox drained on reconnect", outboxAfter === 0, `outbox=${outboxAfter}`);
    rec("C5 offline enquiry delivered (lead saved)", leadsAfter > leadsBefore, `leads ${leadsBefore}→${leadsAfter}`);
    await page.close();
  }
} catch (e) {
  rec("harness", false, String(e?.message || e));
} finally {
  await browser.close();
}

const failed = checks.filter((c) => !c.pass);
console.log(`\nST2/ST3 browser: ${checks.length - failed.length}/${checks.length} passed`);
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify({ checks }, null, 2));
console.log(failed.length ? "BROWSER RESULT: FAIL" : "BROWSER RESULT: PASS");
process.exit(failed.length ? 1 : 0);
