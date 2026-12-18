const levels = ["info", "low", "moderate", "high", "critical"];
const block = detail => ({ status: "fail", detail, fix: "Resolve the issue and repeat pnpm audit." });
const object = value => value && typeof value === "object" && !Array.isArray(value);

export function auditResult(run) {
  let result;
  try {
    result = run();
  } catch (error) {
    return block(error.code === "ETIMEDOUT" ? "Audit timeout" : "Audit process interrupted or unavailable");
  }
  const { stdout, stderr, status } = result;
  const output = stdout + stderr;
  if (/EAI_AGAIN|ENOTFOUND/.test(output)) return block("Registry DNS failure");
  if (/ETIMEDOUT|ESOCKETTIMEDOUT/.test(output)) return block("Audit timeout");
  if (/ECONN|EHOSTUNREACH|ENETUNREACH|ERR_PNPM_FETCH/.test(output)) return block("Registry connection failure");
  let data;
  try {
    data = JSON.parse(stdout);
  } catch {
    return block("Invalid audit JSON");
  }
  if (data?.error) return block("Registry returned an audit error");
  const counts = data?.metadata?.vulnerabilities;
  if (!object(data?.advisories) || !object(counts) ||
      !levels.every(key => Number.isSafeInteger(counts[key]) && counts[key] >= 0)) {
    return block("Incomplete audit metadata");
  }
  const entries = Object.values(data.advisories);
  if (entries.some(a => !levels.includes(a?.severity) || !a.module_name) ||
      levels.some(key => (counts[key] > 0) !== entries.some(a => a.severity === key))) {
    return block("Inconsistent advisory details");
  }
  if (status !== (entries.length ? 1 : 0)) return block("Unexpected audit exit status");
  const severe = entries.filter(a => ["critical", "high"].includes(a.severity));
  if (severe.length) return block(severe.map(a => a.severity + ": " + a.module_name).join(", "));
  return entries.length ? { status: "warn", detail: entries.length + " lower severity advisories" } : { status: "pass" };
}
