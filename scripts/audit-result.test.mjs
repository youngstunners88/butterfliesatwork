import assert from "node:assert/strict";
import { test } from "node:test";
import { auditResult } from "./audit-result.mjs";

function report(severity) {
  const vulnerabilities = {info:0, low:0, moderate:0, high:0, critical:0};
  if (severity) vulnerabilities[severity]++;
  return {advisories: severity ? {1:{module_name:"fixture", severity}} : {}, metadata:{vulnerabilities}};
}
for (const [name, data, status, expected] of [
  ["clean", report(), 0, "pass"], ["moderate", report("moderate"), 1, "warn"],
  ["high", report("high"), 1, "fail"], ["critical", report("critical"), 1, "fail"],
  ["missing", {}, 0, "fail"], ["inconsistent", {...report("high"), advisories:{}}, 0, "fail"],
  ["registry", {error:{}}, 1, "fail"], ["unexpected exit", report(), 2, "fail"],
]) test(name, () => assert.equal(auditResult(() => ({stdout:JSON.stringify(data), stderr:"", status})).status, expected));
for (const [stdout, pattern] of [["EAI_AGAIN", /DNS/], ["ECONNRESET", /connection/], ["<html>", /JSON/]]) {
  test(stdout, () => assert.match(auditResult(() => ({stdout, stderr:"", status:1})).detail, pattern));
}
for (const code of ["ETIMEDOUT", "EINTR"]) test(code, () => {
  const result = auditResult(() => { throw Object.assign(new Error(), {code}); });
  assert.equal(result.status, "fail");
  assert.match(result.detail, code === "ETIMEDOUT" ? /timeout/ : /interrupted/);
});
