import { Socket } from "node:net";
import { mkdtempSync, cpSync, symlinkSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, basename } from "node:path";
import assert from "node:assert/strict";
import { capture } from "./capture.mjs";

if (process.argv[2] !== "--render") {
  const dir = mkdtempSync(join(tmpdir(), "baw-render-"));
  try {
    cpSync(".next", join(dir, ".next"), {recursive:true, filter: p => basename(p) !== "cache"});
    for (const name of ["node_modules", "content", "public"]) symlinkSync(resolve(name), join(dir, name), "dir");
    const result = capture(process.execPath, [process.argv[1], "--render"], {
      cwd:dir, timeout:60000, env:{NODE_ENV:"production", BAW_LOCAL_DATA_DIR:join(dir, ".data")},
    });
    console.log(result.stdout);

    if (result.status || !result.stdout.includes("RENDER COMPLETE") || /uncaughtException|unhandledRejection/.test(result.stderr)) {
      throw new Error(result.stderr.slice(0,1400) || "Incomplete storefront render");
    }
  } finally {
    rmSync(dir, {recursive:true, force:true});
  }
} else {
  const {default: next} = await import("next");
  const {createRequestResponseMocks} = await import("next/dist/server/lib/mock-request.js");
  const app = next({dev:false, dir:process.cwd(), hostname:"localhost", port:3100});
  try {
    await app.prepare();
    const handle = app.getRequestHandler();
    const routes = new Set(["/","/shop","/cart","/checkout","/custom-orders","/about-contact","/nails","/our-work","/track","/privacy","/terms","/custom","/about"]);
    const legacy = new Map([["/about","/about-contact"],["/custom","/custom-orders"]]);
    for (const url of routes) {
      const chunks = [];
      const {req,res} = createRequestResponseMocks({url,socket:new Socket(), headers:{host:"localhost:3100",accept:"text/html"}, resWriter:chunk=>{chunks.push(Buffer.from(chunk));return true;}});
      await handle(req,res);
      const html = Buffer.concat(chunks).toString();
      console.log(url,res.statusCode,html.length);
      if (legacy.has(url)) {
        assert.equal(res.statusCode,301,url);
        assert.equal(res.getHeader("location"),legacy.get(url));
        continue;
      }
      assert.equal(res.statusCode,200,url);
      assert.equal(res.getHeader("x-content-type-options"),"nosniff");
      assert.ok(res.getHeader("content-security-policy"),url);
      if (url === "/shop") {
        const products = [...html.matchAll(/href="(\/shop\/[a-z0-9-]+)"/gi)];
        assert.ok(products.length, "No product links on shop page");
        for (const match of products) routes.add(match[1]);
      }
      assert.match(html,/<main\b/);
      assert.doesNotMatch(html,/__next_error__|NEXT_HTTP_ERROR_FALLBACK/);
      if (url === "/") {
        const { redirects } = JSON.parse(readFileSync(".next/routes-manifest.json","utf8"));
        for (const [source,destination] of legacy) {
          assert.ok(html.includes('href="'+destination+'"'));
          assert.ok(!html.includes('href="'+source+'"'));
          assert.ok(redirects.some(r=>r.source===source && r.destination===destination && r.statusCode===301));
        }
      }
    }
    console.log("RENDER COMPLETE");
  } finally { await app.close(); }
}
