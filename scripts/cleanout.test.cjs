/* eslint-disable @typescript-eslint/no-require-imports -- This harness stubs the CommonJS loader to run Next server modules in isolation. */
/* Local regression tests. The real Next actions run with only the framework request
 * boundary and outbound providers mocked. No .env files or existing data are loaded. */
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { mkdtempSync, readFileSync, rmSync } = require("node:fs");
const Module = require("node:module");
const os = require("node:os");
const path = require("node:path");
const { after, before, test } = require("node:test");
const ts = require("typescript");
const sharp = require("sharp");

const temp = mkdtempSync(path.join(os.tmpdir(), "baw-regression-"));
for (const key of Object.keys(process.env)) {
  if (/^(?:BLOB_|NETLIFY|SITE_ID$|AWS_LAMBDA|LAMBDA_TASK|GROQ|OPENROUTER|AI_GATEWAY|VERCEL|ADMIN_|TURNSTILE|RESEND|OWNER_EMAIL|FROM_EMAIL|NEXT_PUBLIC_)/.test(key)) {
    delete process.env[key];
  }
}
Object.assign(process.env, {
  BAW_LOCAL_DATA_DIR: temp,
  ADMIN_SESSION_SECRET: "synthetic session secret for tests only",
  OWNER_EMAIL: "owner@example.test",
  FROM_EMAIL: "fixture@example.test",
  RESEND_API_KEY: "synthetic-email-provider",
  TURNSTILE_SECRET_KEY: "synthetic-spam-provider",
  NEXT_PUBLIC_SITE_URL: "http://localhost:4317",
  VERCEL: "1", // Simulate only the platform's IP header. Storage still uses temp files.
});

const jar = new Map();
let ip = "192.0.2.1";
let cookieWrites = [];
const mail = [];
let mailUnavailable = false;
const modelRequests = [];
const redirect = (location) => { throw Object.assign(new Error("fixture redirect"), { location, digest: `NEXT_REDIRECT;${location}` }); };
const mocks = {
  "server-only": {},
  "next/navigation": { redirect },
  "next/cache": { revalidatePath() {} },
  "next/headers": {
    async headers() { return new Headers({ "x-vercel-forwarded-for": ip }); },
    async cookies() {
      return {
        get(name) { return jar.has(name) ? { value: jar.get(name) } : undefined; },
        set(name, value, options) {
          cookieWrites.push({ name, options });
          if (options.maxAge === 0) jar.delete(name);
          else jar.set(name, value);
        },
      };
    },
  },
};
const actualLoad = Module._load;
const actualResolve = Module._resolveFilename;
const root = path.resolve(__dirname, "..");
Module._load = function (specifier, ...args) {
  if (Object.hasOwn(mocks, specifier)) return mocks[specifier];
  return actualLoad.call(this, specifier, ...args);
};
Module._resolveFilename = function (specifier, ...args) {
  return actualResolve.call(this, specifier.startsWith("@/") ? path.join(root, specifier.slice(2)) : specifier, ...args);
};
require.extensions[".ts"] = (module, filename) => {
  const result = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  });
  module._compile(result.outputText, filename);
};
// Keep actual NextResponse and stub only the post-response scheduling boundary.
mocks["next/server"] = { ...require("next/server"), after() {} };

const originalFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  if (String(url) === "https://api.resend.com/emails") {
    mail.push(JSON.parse(init.body));
    if (mailUnavailable) return new Response(null, {status:503});
    return Response.json({ id: "fixture-email" });
  }
  if (String(url).startsWith("https://challenges.cloudflare.com/")) {
    const [action, hostname = "localhost"] = init.body.get("response").split("@");
    return Response.json({ success: true, action, hostname });
  }
  if (String(url).startsWith("https://api.groq.com/")) {
    const body = JSON.parse(init.body);
    modelRequests.push(body);
    return Response.json({
      id: "fixture-model", created: 0, model: body.model, object: "chat.completion",
      choices: [{ index: 0, message: { role: "assistant", content: "Check the official payment page for EFT details." }, finish_reason: "stop" }],
      usage: { prompt_tokens: 12, completion_tokens: 11, total_tokens: 23 },
    });
  }
  throw new Error("Unexpected external request from a local test");
};

const checkout = require("../lib/orders/actions.ts");
const orders = require("../lib/orders/index.ts");
const access = require("../lib/orders/access.ts");
const { MAX_PROOF_BYTES, PROOF_TOO_LARGE } = require("../lib/orders/proof-limit.ts");
const auth = require("../lib/auth.ts");
const otp = require("../lib/admin/otp.ts");
const admin = require("../lib/admin/actions.ts");
const forms = require("../lib/forms/actions.ts");
const reviews = require("../lib/reviews/actions.ts");
const reviewStore = require("../lib/reviews/index.ts");
const content = require("../lib/content/index.ts");
const assistant = require("../lib/assistant/actions.ts");
const { store } = require("../lib/orders/store.ts");
const { verifyTurnstile } = require("../lib/turnstile.ts");
const { sameOrigin } = require("../lib/request.ts");
const outbox = require("../app/api/outbox/route.ts");
const csv = require("../app/api/admin/orders.csv/route.ts");
const proofDownload = require("../app/api/admin/proof/[id]/route.ts");
const fields = { name: "Synthetic Customer", email: "customer@example.test", phone: "0821234567" };
const shipping = { address: "12 Fixture Avenue", city: "Johannesburg", province: "Gauteng", postalCode: "2000" };
let order;
let other;

function payload(values) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) fd.set(k, v);
  return fd;
}
async function location(action) {
  try {
    await action;
  } catch (error) {
    if (error.location) return error.location;
    throw error;
  }
  assert.fail("Expected the action to redirect");
}
const image = () => sharp({ create: { width: 4, height: 4, channels: 3, background: "#ecd0da" } }).png().withMetadata().toBuffer();
const bookingDate = (day) => {
  const date = new Date();
  while (date.getUTCDay() !== day || date <= new Date()) date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
};

before(async () => {
  process.env.ADMIN_PASSWORD_HASH = await auth.hashPassword("Synthetic-owner-password-42");
});
after(() => {
  Module._load = actualLoad;
  Module._resolveFilename = actualResolve;
  globalThis.fetch = originalFetch;
  rmSync(temp, { recursive: true, force: true });
});

test("checkout rejects empty carts and unlisted products and uses server prices", async () => {
  const base = { ...fields, ...shipping, checkoutKey: randomUUID(), "cf-turnstile-response": "checkout@localhost" };
  assert.match((await checkout.placeOrder(null, payload({ ...base, items: "[]" }))).message, /empty/);
  assert.match((await checkout.placeOrder(null, payload({ ...base, items: '[{"slug":"missing","quantity":1}]' }))).message, /isn't available/);
  const product = await content.getProduct("cellphone-charm");
  const items = JSON.stringify([{ slug: product.slug, quantity: 2, price: 1 }]);
  const fd = payload({ ...base, items });
  const responses = await Promise.all([location(checkout.placeOrder(null, fd)), location(checkout.placeOrder(null, fd))]);
  assert.equal(responses[0], responses[1]);
  const paymentUrl = new URL(responses[0], process.env.NEXT_PUBLIC_SITE_URL);
  const all = await orders.listOrders();
  assert.equal(all.length, 1);
  [order] = all;
  assert.equal(order.subtotal, product.price * 2);
  assert.equal(order.courier, null);
  assert.equal(mail.length, 2);
  assert.deepEqual(mail[0].to, [process.env.OWNER_EMAIL]);
  assert.equal(mail[0].reply_to, fields.email);
  assert.deepEqual(mail[1].to, [fields.email]);
  assert.ok(mail[1].html.includes(paymentUrl.href));
  assert.ok(!mail[0].html.includes(order.accessKey));
  // Reference is a full BAW-<uuidv4> (40 chars, 122 random bits), not a short/sequential ID.
  assert.equal(order.reference.length, 40);
  assert.match(order.reference, /^BAW-[0-9A-F]{8}-[0-9A-F]{4}-4[0-9A-F]{3}-[89AB][0-9A-F]{3}-[0-9A-F]{12}$/);
  assert.match(order.accessKey ?? "", /^[\w-]{43}$/);
  assert.notEqual(order.accessKey, order.reference);
  assert.equal(paymentUrl.pathname, `/pay/${order.reference}`);
  assert.equal(paymentUrl.searchParams.get("key"), order.accessKey);
  assert.equal(access.hasOrderAccess(order, paymentUrl.searchParams.get("key")), true);
  assert.equal(access.hasOrderAccess(order, order.reference), false);
  assert.equal(access.hasOrderAccess(order, undefined), false);
  assert.equal(access.hasOrderAccess(order, "A".repeat(43)), false);
  assert.equal((await checkout.placeOrder(null, payload({ ...base, items, name: "Different Fixture" }))).ok, false);

  await location(checkout.placeOrder(null, payload({ ...base, items, checkoutKey: randomUUID(), email: "another@example.test" })));
  other = (await orders.listOrders()).find((entry) => entry.id !== order.id);
  assert.equal(access.hasOrderAccess(other, order.accessKey), false);
  assert.equal((await checkout.trackOrder(null, payload({ reference: order.id, email: other.customer.email }))).ok, false);
  const lookup = await checkout.trackOrder(null, payload({ reference: order.id, email: order.customer.email }));
  assert.equal(lookup.ok, true);
  assert.equal("customer" in lookup.order, false);
  assert.equal(JSON.stringify(lookup).includes(order.accessKey), false);
  const withCourier = await orders.updateOrder(order.id, { courier: 35 });
  assert.equal(withCourier.subtotal, product.price * 2);
  const quoted = await checkout.trackOrder(null, payload({ reference: order.id, email: order.customer.email }));
  assert.equal(quoted.order.courierQuoted, true);
  assert.equal(quoted.order.total, product.price * 2 + 35);
  assert.equal((await checkout.trackOrder(null, payload({ reference: "BAW-UNKNOWN-000000", email: fields.email }))).ok, false);
});

test("proof upload checks the key, validates bytes, and blocks closed orders", async () => {
  const photo = new File([await image()], "sample.png", { type: "image/png" });
  const base = { orderId: order.id, orderKey: order.accessKey, "cf-turnstile-response": "proof-of-payment@localhost" };
  assert.equal((await checkout.uploadProof(null, payload({ ...base, orderKey: other.accessKey, proof: photo }))).ok, false);
  assert.equal((await checkout.uploadProof(null, payload({ ...base, proof: new File(["not a png"], "fake.png") }))).ok, false);
  assert.equal(MAX_PROOF_BYTES, 4 * 1024 * 1024);
  assert.deepEqual(await checkout.uploadProof(null, payload({
    ...base, proof: new File([new Uint8Array(MAX_PROOF_BYTES + 1)], "big.pdf"),
  })), { ok: false, message: PROOF_TOO_LARGE });
  const pdfHeader = Buffer.from("%PDF-1.4\n");
  const pdfFooter = Buffer.from("\n%%EOF\n");
  const pdf = Buffer.concat([pdfHeader, Buffer.alloc(MAX_PROOF_BYTES - pdfHeader.length - pdfFooter.length, 32), pdfFooter]);
  assert.equal((await checkout.uploadProof(null, payload({
    ...base, proof: new File([pdf], "boundary.pdf", { type: "application/pdf" }),
  }))).ok, true);
  const first = await orders.getOrder(order.id);
  assert.deepEqual(Buffer.from((await orders.readProof(first)).bytes), pdf);
  assert.equal((await checkout.uploadProof(null, payload({ ...base, proof: photo }))).ok, true);
  const recorded = await orders.getOrder(order.id);
  const stored = await orders.readProof(recorded);
  assert.equal(await orders.readProof(first), null);
  assert.equal(recorded.subtotal, first.subtotal);
  assert.equal(recorded.courier, first.courier);
  const metadata = await sharp(stored.bytes).metadata();
  assert.equal(metadata.format, "webp");
  assert.equal(metadata.exif, undefined);
  await orders.setStatus(order.id, "paid");
  await orders.setStatus(other.id, "cancelled");
  assert.match((await checkout.uploadProof(null, payload({ ...base, proof: photo }))).message, /paid/);
  assert.match((await checkout.uploadProof(null, payload({ ...base, orderKey: other.accessKey, orderId: other.id, proof: photo }))).message, /cancelled/);
  assert.equal((await orders.getOrder(other.id)).payment.proof, null);
});

test("owner flow requires a password before resend and enforces code rotation and single use", async () => {
  const beforeMail = mail.length;
  assert.match((await admin.resendSignInCode()).message, /password/);
  assert.equal(mail.length, beforeMail);
  const params = Promise.resolve({ id: order.id });
  const req = new Request("http://localhost/api/admin/proof");
  assert.equal((await proofDownload.GET(req, { params })).status, 401);
  assert.equal(await location(admin.changeStatus(payload({ id: other.id, status: "paid" }))), "/admin");
  assert.equal((await orders.getOrder(other.id)).status, "cancelled");

  assert.equal(await location(admin.signIn(null, payload({ password: "Synthetic-owner-password-42" }))), "/owner-login?code=1");
  const first = />(\d{6})<\//.exec(mail.at(-1).html)[1];
  const initialId = await auth.getOtpChallenge();
  assert.match((await admin.resendSignInCode()).message, /New code sent/);
  assert.equal(await otp.consumeOtp(initialId, first), "expired");
  const code = />(\d{6})<\//.exec(mail.at(-1).html)[1];
  const id = await auth.getOtpChallenge();
  assert.equal(await location(admin.verifySignInCode(null, payload({ code: code.replace(/^(\d{3})/, "$1 ") }))), "/admin");
  assert.equal(await otp.consumeOtp(id, code), "expired");
  assert.equal(await auth.isSignedIn(), true);
  assert.equal(cookieWrites.at(-1).options.httpOnly, true);
  assert.equal(cookieWrites.at(-1).options.sameSite, "lax");
  const download = await proofDownload.GET(req, { params });
  assert.equal(download.status, 200);
  assert.match(download.headers.get("content-disposition"), /^attachment/);
  assert.match(download.headers.get("cache-control"), /no-store/);
  const cookieName = "__Host-baw_admin";
  const secondDevice = jar.get(cookieName);
  await auth.createSession();
  const copied = jar.get(cookieName);
  assert.notEqual(copied, secondDevice);
  const registry = (await (await store()).readVersion("security/sessions.json")).value;
  assert.ok(!registry.includes(copied));
  await admin.quoteCourier(payload({id:order.id,courier:"42.50"}));
  await admin.quoteCourier(payload({id:order.id,courier:"-10"}));
  assert.equal((await orders.getOrder(order.id)).courier,42.5);
  assert.ok(copied);
  await admin.saveNote(payload({ id: order.id, note: "Synthetic private owner note" }));
  await admin.changeStatus(payload({ id: order.id, status: "paid", note: "Synthetic receipt update" }));
  const updated = await orders.getOrder(order.id);
  assert.equal(updated.customer.notes, "Synthetic private owner note");
  assert.equal(updated.timeline.at(-1).note, "Synthetic receipt update");
  assert.equal(updated.timeline.some((entry) => entry.note === updated.customer.notes), false);
  for (const query of ["", "?format=accounting"]) {
    const response = await csv.GET(new Request("http://localhost/api/admin/orders.csv" + query));
    assert.equal(response.status, 200);
    assert.match(response.headers.get("cache-control"), /no-store/);
    const body = await response.text();
    assert.ok(body.includes(order.id));
    assert.ok(!body.includes(order.accessKey));
    if (query) assert.ok(!body.includes(other.id));
  }
  assert.equal(await location(admin.signOut()), "/owner-login");
  assert.equal(await auth.isSignedIn(), false);
  assert.equal((await proofDownload.GET(req, { params })).status, 401);
  jar.set(cookieName, copied);
  assert.equal(await auth.isSignedIn(), false);
  assert.equal((await proofDownload.GET(req, { params })).status, 401);
  assert.equal((await csv.GET(req)).status, 401);
  jar.set(cookieName, secondDevice);
  assert.equal(await auth.isSignedIn(), true);
  assert.equal((await proofDownload.GET(req, { params })).status, 200);
  process.env.ADMIN_SESSION_EPOCH = "fixture-rotated";
  assert.equal(await auth.isSignedIn(), false);
  assert.equal((await proofDownload.GET(req, { params })).status, 401);
  delete process.env.ADMIN_SESSION_EPOCH;
  jar.delete(cookieName);

  const pending = await otp.issueOtp();
  const results = await Promise.all([otp.consumeOtp(pending.id, pending.code), otp.consumeOtp(pending.id, pending.code)]);
  assert.deepEqual(results.sort(), ["expired", "ok"]);
  const expired = await otp.issueOtp();
  const driver = await store();
  const current = await driver.readVersion("security/otp.json");
  const past = { ...JSON.parse(current.value), expiresAt: Date.now() - 1 };
  assert.equal(await driver.compareAndSet("security/otp.json", current.version, JSON.stringify(past)), true);
  assert.equal(await otp.consumeOtp(expired.id, expired.code), "expired");
  const locked = await otp.issueOtp();
  const wrong = locked.code === "000000" ? "000001" : "000000";
  for (let attempt = 0; attempt < 4; attempt++) assert.equal(await otp.consumeOtp(locked.id, wrong), "bad");
  assert.equal(await otp.consumeOtp(locked.id, wrong), "locked");
  assert.equal(await otp.consumeOtp(locked.id, locked.code), "locked");

  ip = "192.0.2.28";
  for (let attempt = 0; attempt < 5; attempt++) {
    assert.match((await admin.signIn(null, payload({ password: "wrong" }))).message, /doesn't match/);
  }
  assert.match((await admin.signIn(null, payload({ password: "Synthetic-owner-password-42" }))).message, /Too many attempts/);
});

test("form validation, replay deduplication, email safety and review moderation", async () => {
  const service = (await content.getNailServices())[0];
  const settings = await content.getSettings();
  const booking = {
    ...fields, service: service.slug, suburb: "Fixture suburb", areaAck: "on",
    timeWindow: settings.timeWindows[0].label, "cf-turnstile-response": "nail-booking@localhost",
  };
  assert.ok((await forms.submitBooking(null, payload({ ...booking, date: "2099-02-30" }))).errors.date);
  assert.ok((await forms.submitBooking(null, payload({ ...booking, date: bookingDate(0) }))).errors.date);
  assert.ok((await forms.submitBooking(null, payload({ ...booking, date: bookingDate(6), timeWindow: settings.timeWindows.at(-1).label }))).errors.timeWindow);
  const valid = { ...booking, date: bookingDate(2) };
  assert.equal(await location(forms.submitBooking(null, payload(valid))), "/thank-you?type=booking");
  const count = (await (await store()).list("leads/")).length;
  assert.equal(await location(forms.submitBooking(null, payload(valid))), "/thank-you?type=booking");
  assert.equal((await (await store()).list("leads/")).length, count);
  const contact = { ...fields, topic: "other", message: "Fixture enquiry for the studio" };
  assert.ok((await forms.submitContact(null, payload({ ...contact, email: "bad@example.test\r\nAdded: true" }))).errors.email);
  assert.match((await forms.submitContact(null, payload(contact))).message, /spam check/);
  const replay = (token, origin = "https://localhost") => new Request("http://localhost/api/outbox", {
    method: "POST",
    headers: { origin, host: "localhost", "content-type": "application/json" },
    body: JSON.stringify({ kind: "contact", fields: contact, token }),
  });
  assert.equal((await outbox.POST(replay("contact@localhost", "https://other.example"))).status, 403);
  const sent = await outbox.POST(replay("contact@localhost"));
  assert.equal((await sent.json()).ok, true);
  assert.equal((await (await outbox.POST(replay("contact@localhost"))).json()).ok, true);
  assert.equal((await (await store()).list("leads/")).length, count + 1);
  assert.equal(await verifyTurnstile("contact@different.example", ip, "contact"), false);
  assert.equal(await verifyTurnstile("nail-booking@localhost", ip, "contact"), false);
  assert.equal(await verifyTurnstile("contact@localhost", ip, "contact"), true);

  const custom = {
    ...fields, ...shipping, type: "custom", description: "Please make a synthetic sample.",
    quantity: "1", courierAck: "on", "cf-turnstile-response": "order-request@localhost",
  };
  assert.ok((await forms.submitOrder(null, payload({ ...custom, postalCode: "12" }))).errors.postalCode);
  assert.ok((await forms.submitOrder(null, payload({ ...custom, phone: "0000000000" }))).errors.phone);
  assert.equal(await location(forms.submitOrder(null, payload(custom))), "/thank-you?type=custom");

  const quote = "Synthetic feedback from a test customer.";
  const review = payload({ name: "Test Surname", quote, context: "Fixture", rating: "5", "cf-turnstile-response": "review@localhost" });
  await reviews.submitReview(null, review);
  await reviews.submitReview(null, review);
  const pending = await reviewStore.readPending();
  assert.equal(pending.length, 1);
  assert.equal((await content.getTestimonials()).some((entry) => entry.quote === quote), false);
  await reviewStore.approveReview(pending[0].id);
  assert.equal((await content.getTestimonials()).find((entry) => entry.quote === quote).name, "Test");
  process.env.GROQ_API_KEY = "synthetic-model-provider";
  assert.equal((await assistant.askFlutter(`Please check ${order.reference} for ${fields.email}`)).askFor, "order");
  assert.equal(modelRequests.length, 0);
  const answer = await assistant.askFlutter("How do I pay?", [
    { role: "user", content: `Use ${fields.email} for ${order.reference}` },
    { role: "assistant", content: `Receipt at ${access.paymentPath(order)}` },
  ]);
  assert.match(answer.text.join(" "), /official payment page/);
  assert.equal(modelRequests.length, 1);
  assert.equal(modelRequests[0].max_tokens, 320);
  const sentToModel = JSON.stringify(modelRequests[0]);
  assert.ok(!sentToModel.includes(fields.email) && !sentToModel.includes(order.accessKey));
  delete process.env.GROQ_API_KEY;
  assert.equal(sameOrigin(new Request("https://localhost/api", {
    headers: { origin: "https://other.example", "x-forwarded-host": "other.example" },
  })), false);
});

test("logout endpoint revokes only a same-origin request and redirects with GET", async () => {
  const logout = require("../app/api/admin/logout/route.ts");
  await auth.createSession();
  const name = "__Host-baw_admin";
  const original = jar.get(name);
  const request = origin => new Request("https://example.test/api/admin/logout", {
    method: "POST", headers: {origin},
  });
  assert.equal((await logout.POST(request("https://other.test"))).status, 403);
  assert.equal(await auth.isSignedIn(), true);
  const response = await logout.POST(request("https://example.test"));
  assert.equal(response.status, 303);
  assert.equal(response.headers.get("location"), "https://example.test/owner-login");
  jar.set(name, original);
  assert.equal(await auth.isSignedIn(), false);
  jar.delete(name);
});

test("email outage preserves a single order and a usable payment redirect on retry", async () => {
  ip = "192.0.2.94";
  const before = (await orders.listOrders()).length;
  const sent = mail.length;
  const fd = payload({
    ...fields, ...shipping, checkoutKey: randomUUID(),
    "cf-turnstile-response": "checkout@localhost",
    items: JSON.stringify([{slug:"cellphone-charm", quantity:1}]),
  });
  mailUnavailable = true;
  try {
    const first = await location(checkout.placeOrder(null, fd));
    assert.equal(await location(checkout.placeOrder(null, fd)), first);
    assert.equal(mail.length, sent + 2);
    const url = new URL(first, process.env.NEXT_PUBLIC_SITE_URL);
    const saved = await orders.getOrder(url.pathname.split("/").at(-1));
    assert.ok(saved && access.hasOrderAccess(saved, url.searchParams.get("key")));
    assert.equal((await orders.listOrders()).length, before + 1);
  } finally {
    mailUnavailable = false;
  }
});

test("missing or unreadable session records deny access and expired entries are pruned", async () => {
  const driver = await store();
  const key = "security/sessions.json";
  await auth.createSession();
  assert.equal(await auth.isSignedIn(), true);
  await driver.del(key);
  assert.equal(await auth.isSignedIn(), false);
  await driver.set(key, "{");
  assert.equal(await auth.isSignedIn(), false);
  await driver.set(key, JSON.stringify([{digest:"a".repeat(64), expires:Date.now()-1}]));
  await auth.createSession();
  assert.equal(JSON.parse((await driver.readVersion(key)).value).length, 1);
  await auth.destroySession();
});
