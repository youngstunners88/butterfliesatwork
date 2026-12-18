import { spawnSync } from "node:child_process";
import { closeSync, mkdtempSync, openSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Some runners deny socket pairs used by Node for child pipes.
export function capture(command, args, options = {}) {
  const dir = mkdtempSync(join(tmpdir(), "baw-cli-"));
  const files = ["stdout", "stderr"].map(name => join(dir, name));
  const descriptors = [];
  try {
    for (const file of files) descriptors.push(openSync(file, "wx", 0o600));
    const result = spawnSync(command, args, {
      timeout: 20000, ...options, stdio: ["ignore", ...descriptors],
    });
    if (result.error) throw result.error;
    if (result.signal || result.status == null) throw new Error("Command interrupted");
    const [stdout, stderr] = files.map(file => {
      if (statSync(file).size > 16 * 1024 * 1024) throw new Error("Command output too large");
      return readFileSync(file, "utf8");
    });
    return { status: result.status, stdout, stderr };
  } finally {
    for (const fd of descriptors) closeSync(fd);
    rmSync(dir, { recursive: true, force: true });
  }
}
