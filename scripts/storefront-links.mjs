import assert from "node:assert/strict";

const port = process.env.BAW_LOCAL_PORT || "3100";
assert.match(port, /^\d{1,5}$/);
assert.ok(Number(port) >= 1 && Number(port) <= 65535);
const base = `http://127.0.0.1:${port}`;
const home = await fetch(base);
assert.equal(home.status, 200);
const html = await home.text();
for (const [legacy, current] of [["/custom", "/custom-orders"], ["/about", "/about-contact"]]) {
  assert.ok(html.includes(`href="${current}"`), `Missing navigation to ${current}`);
  assert.ok(!html.includes(`href="${legacy}"`), `Navigation still points to ${legacy}`);
  const redirect = await fetch(base + legacy, { redirect: "manual" });
  assert.equal(redirect.status, 301);
  assert.equal(new URL(redirect.headers.get("location"), base).pathname, current);
  assert.equal((await fetch(base + current)).status, 200);
}
console.log("Storefront navigation and legacy redirects passed.");
