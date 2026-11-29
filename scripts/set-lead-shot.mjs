#!/usr/bin/env node
/**
 * Choose which campaign shot leads each product card.
 *
 * The ingest appends shots in filename order, which can put the same scene at the top of
 * two products and make the grid look duplicated. This rewrites styledOn[] so the named
 * scene comes first and the rest keep their order.
 *
 * Usage: node scripts/set-lead-shot.mjs
 */
import fs from "node:fs";
import path from "node:path";

const CONTENT = path.join(process.cwd(), "content", "products");

/** slug -> substring of the scene filename that should lead */
const LEAD = {
  "cellphone-charm": "dad-daughter",
  "phone-charm-earrings": "poolside",
  "bible-bookmark": "bible-morning",
  "adjustable-bracelet": "hands-stack",
  "stretch-bracelet": "court-sunset",
  "beaded-earrings": "motion-spin",
  "cord-charm-bracelet": "street-orange",
};

let changed = 0;
for (const [slug, needle] of Object.entries(LEAD)) {
  const file = path.join(CONTENT, `${slug}.json`);
  if (!fs.existsSync(file)) continue;
  const doc = JSON.parse(fs.readFileSync(file, "utf8"));
  const styled = doc.styledOn ?? [];
  if (styled.length < 2) continue;

  const idx = styled.findIndex((s) => (s.scene ?? "").includes(needle));
  if (idx <= 0) continue;

  const next = [styled[idx], ...styled.filter((_, i) => i !== idx)];
  doc.styledOn = next;
  fs.writeFileSync(file, `${JSON.stringify(doc, null, 2)}\n`);
  console.log(`${slug}: led with ${next[0].scene}`);
  changed++;
}
console.log(`${changed} product(s) reordered`);
