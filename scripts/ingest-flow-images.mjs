#!/usr/bin/env node
/**
 * pnpm ingest-images
 * -----------------------------------------------------------------------------
 * Takes the AI-styled "worn by" photographs you generate in Google Flow and wires
 * them into the catalogue.
 *
 * Drop files here:
 *     assets/flow-in/<product-slug>/anything.jpg
 *     assets/flow-in/<product-slug>/alt.txt      (optional, one alt line per image)
 *
 * Then run `pnpm ingest-images`. For each folder it:
 *   1. crops the letterbox/UI edges Flow sometimes leaves,
 *   2. resizes to a sane catalogue width and strips metadata (no GPS),
 *   3. writes public/images/products/<slug>/styled/<n>.jpg,
 *   4. updates content/products/<slug>.json -> styledOn[] with matching alt text,
 *   5. refuses to touch a product whose slug doesn't exist.
 *
 * The site labels every one of these as "AI-styled · piece is real" in the UI, so
 * they can never be mistaken for a photo of the owner's own work.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const IN = path.join(ROOT, "assets", "flow-in");
const CONTENT = path.join(ROOT, "content", "products");
const PUBLIC = path.join(ROOT, "public", "images", "products");

const IMAGE_EXT = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif"]);

const dim = (s) => `\x1b[2m${s}\x1b[0m`;
const green = (s) => `\x1b[38;5;71m${s}\x1b[0m`;
const yellow = (s) => `\x1b[38;5;179m${s}\x1b[0m`;
const red = (s) => `\x1b[38;5;167m${s}\x1b[0m`;

function magick(...args) {
  try {
    execFileSync("magick", args, { stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}

/** Crop the letterbox/UI bars Flow sometimes leaves around a generated frame. */
function prepare(src, dest) {
  let bbox = "";
  try {
    bbox = execFileSync("magick", [src, "-colorspace", "Gray", "-edge", "1", "-threshold", "12%", "-fuzz", "1%", "-format", "%@", "info:"], {
      encoding: "utf8",
    });
  } catch {
    bbox = "";
  }

  const args = [src];
  const m = bbox.match(/^(\d+)x(\d+)\.?\+?(\d+)?\+?(\d+)?/);
  const [ow, oh] = execFileSync("magick", ["identify", "-format", "%w %h", src], { encoding: "utf8" }).split(" ").map(Number);
  if (m) {
    const w = Number(m[1]);
    const h = Number(m[2]);
    const x = Number(m[3] ?? 0);
    const y = Number(m[4] ?? 0);
    if (w > ow / 3 && h > oh / 3 && (w < ow * 0.98 || h < oh * 0.98)) {
      const pad = 6;
      const cx = Math.max(0, x - pad);
      const cy = Math.max(0, y - pad);
      const cw = Math.min(ow - cx, w + pad * 2);
      const ch = Math.min(oh - cy, h + pad * 2);
      args.push("-crop", `${cw}x${ch}+${cx}+${cy}`, "+repage");
    }
  }

  args.push("-auto-orient", "-resize", "1400x1750>", "-strip", "-colorspace", "sRGB", "-quality", "86", "-sampling-factor", "4:2:0", dest);
  const ok = magick(...args);
  if (!ok) return false;
  return fs.existsSync(dest);
}

function main() {
  if (!fs.existsSync(IN)) {
    fs.mkdirSync(IN, { recursive: true });
    console.log(green(`\n  Created ${path.relative(ROOT, IN)}/`));
    console.log(dim("  Make one folder per product slug, e.g. assets/flow-in/cellphone-charm/,\n  drop your Flow images in, then run `pnpm ingest-images` again.\n"));
    return;
  }

  const folders = fs.readdirSync(IN, { withFileTypes: true }).filter((d) => d.isDirectory());
  if (folders.length === 0) {
    console.log(yellow("\n  assets/flow-in exists but has no folders yet.\n"));
    return;
  }

  let changed = 0;

  for (const folder of folders) {
    const slug = folder.name;
    const jsonPath = path.join(CONTENT, `${slug}.json`);
    if (!fs.existsSync(jsonPath)) {
      console.log(red(`  ✗ ${slug}: no such product (content/products/${slug}.json). Skipped.`));
      continue;
    }

    const dir = path.join(IN, slug);
    const files = fs
      .readdirSync(dir)
      .filter((f) => IMAGE_EXT.has(path.extname(f).toLowerCase()))
      .sort();
    if (files.length === 0) {
      console.log(dim(`  · ${slug}: no images yet`));
      continue;
    }

    const altPath = path.join(dir, "alt.txt");
    const alts = fs.existsSync(altPath)
      ? fs
          .readFileSync(altPath, "utf8")
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

    const product = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
    const outDir = path.join(PUBLIC, slug, "styled");
    fs.mkdirSync(outDir, { recursive: true });

    const styledOn = [];
    files.forEach((file, i) => {
      const destName = `${i}.jpg`;
      const dest = path.join(outDir, destName);
      if (!prepare(path.join(dir, file), dest)) {
        console.log(red(`  ✗ ${slug}/${file}: ImageMagick could not read it. Skipped.`));
        return;
      }
      const alt =
        alts[i] ??
        `An AI-generated young adult wearing the ${product.name.toLowerCase()} from Butterflies @ Work, styled for an editorial catalogue shot`;
      styledOn.push({
        src: `/images/products/${slug}/styled/${destName}`,
        alt,
        scene: file.replace(/\.[^.]+$/, ""),
        aiGenerated: true,
      });
      console.log(green(`  ✓ ${slug}/styled/${destName}`) + dim(`  from ${file}`));
    });

    if (styledOn.length === 0) continue;

    product.styledOn = styledOn;
    fs.writeFileSync(jsonPath, `${JSON.stringify(product, null, 2)}\n`);
    changed++;
    console.log(dim(`    updated content/products/${slug}.json (${styledOn.length} shot${styledOn.length === 1 ? "" : "s"})`));
  }

  console.log(
    changed
      ? green(`\n  Done. ${changed} product${changed === 1 ? "" : "s"} updated. Restart the dev server to see them.\n`)
      : yellow("\n  Nothing to ingest.\n"),
  );
}

main();
