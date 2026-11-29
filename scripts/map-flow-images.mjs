#!/usr/bin/env node
// Map the generated Flow stills onto product folders, with honest alt text,
// then hand off to pnpm ingest-images.
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(".");
const RAW = path.join(ROOT, "assets", "flow-raw");
const IN = path.join(ROOT, "assets", "flow-in");


/** file in assets/flow-raw -> slug -> alt */
const MAP = [
  {
    file: "Three_friends_laughing_on_rooftop_3b32d9ef_2K.jpg",
    name: "group-rooftop",
    to: [
      ["adjustable-bracelet", "Three friends laughing on a Johannesburg rooftop at golden hour, wrists stacked so the pink and white butterfly-charm bracelets catch the light"],
      ["beaded-earrings", "Three friends laughing on a rooftop at golden hour, one wearing blue and gold beaded drop earrings"],
    ],
  },
  {
    file: "Four_hands_stacked_with_bracelets_02edc210_2K.jpg",
    name: "hands-stack",
    to: [
      ["adjustable-bracelet", "Four hands stacked in a circle against a hot pink background, each wrist wearing a different handmade bracelet, the pink butterfly-charm cord bracelet nearest the camera"],
      ["stretch-bracelet", "Four hands stacked on hot pink, one wrist wearing the blue and lilac beaded stretch bracelet with a silver butterfly charm"],
      ["cord-charm-bracelet", "Four hands stacked on hot pink, one wrist wearing the black knotted cord bracelet with its red smiley charm"],
    ],
  },
  {
    file: "Hand_holding_phone_with_charm_89eb64ea_2K.jpg",
    name: "lime-portrait",
    to: [
      ["cellphone-charm", "A young woman in a lime polka-dot blouse holding a pink phone, its beaded charm of yellow and lilac beads with a silver butterfly hanging in sharp focus"],
    ],
  },
  {
    file: "Man_turning_and_grinning_1b078e39_2K.jpg",
    name: "street-orange",
    to: [
      ["cord-charm-bracelet", "A young man turning and grinning in front of a tangerine wall, the black knotted cord bracelet and its red smiley charm sharp on his raised wrist"],
    ],
  },
  {
    file: "Two_women_dancing_mid-spin_b539cf40_2K.jpg",
    name: "motion-spin",
    to: [
      ["beaded-earrings", "Two women dancing mid-spin in lime and magenta outfits, their beaded drop earrings swinging and catching the light"],
    ],
  },
  {
    file: "Two_young_men_high-fiving_560c0eb6_2K.jpg",
    name: "court-sunset",
    to: [
      ["stretch-bracelet", "Two young men high-fiving in mid-air on a dusty basketball court at sunset, the beaded stretch bracelets on their wrists close to camera"],
    ],
  },
  {
    file: "Woman_laughing_with_phone_b8800e0b_2K.jpg",
    name: "flash-cobalt",
    to: [
      ["cellphone-charm", "A young woman laughing against a saturated cobalt wall, holding a phone whose blue beaded charm with a silver butterfly swings into the flash"],
      ["beaded-earrings", "A young woman laughing against a cobalt wall wearing blue and gold beaded drop earrings"],
    ],
  },
  {
    file: "Woman_reading_Bible_at_table_fb1f3f2c_2K.jpg",
    name: "bible-morning",
    to: [
      ["bible-bookmark", "A young woman reading an open Bible at a pale wooden table, the beaded and braided bookmark lying across the page in warm morning light"],
    ],
  },
  {
    file: "Woman_taking_mirror_selfie_a013c461_2K.jpg",
    name: "mirror-pink",
    to: [
      ["phone-charm-earrings", "A mirror selfie against hot pink bathroom tiles, the lime and black beaded phone charm and matching drop earrings both in focus"],
      ["cellphone-charm", "A mirror selfie against hot pink tiles, a beaded phone charm with a silver butterfly hanging from the phone"],
    ],
  },
  {
    file: "Woman_wearing_beaded_drop_earring_8aa2828c_2K.jpg",
    name: "earring-profile",
    to: [
      ["beaded-earrings", "Close profile of a young woman wearing a marbled pink cube beaded drop earring, the second earring soft in the background"],
    ],
  },
  {
    file: "Women_laughing_by_swimming_pool_250e5c6b_2K.jpg",
    name: "poolside",
    to: [
      ["beaded-earrings", "Two women laughing together at the edge of a pool, both wearing beaded drop earrings in the afternoon sun"],
      ["phone-charm-earrings", "Two women laughing by a pool, the matching beaded earrings and phone charm set clearly visible"],
    ],
  },
  {
    file: "Couple_relaxing_in_car_a9ca2b84_2K.jpg",
    name: "car-couple",
    to: [
      ["cord-charm-bracelet", "A couple relaxing in a car in late afternoon light, the red charm cord bracelet visible on his wrist"],
      ["adjustable-bracelet", "A couple relaxing in a car, the beaded bracelet clear on her wrist resting on the seat"],
    ],
  },
  {
    file: "extra-1BXX.jpg",
    name: "dad-daughter",
    to: [
      ["cellphone-charm", "A father holding up a phone for a selfie with his young daughter reaching for it, the beaded phone charm swinging between them"],
      ["phone-charm-earrings", "A father and daughter taking a selfie together, the beaded phone charm hanging from the phone"],
    ],
  },
];

const clean = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const perSlug = new Map();

for (const item of MAP) {
  for (const [slug, alt] of item.to) {
    if (!perSlug.has(slug)) perSlug.set(slug, []);
    perSlug.get(slug).push({ file: item.file, name: item.name, alt });
  }
}

let copies = 0;
for (const [slug, entries] of perSlug) {
  const dir = path.join(IN, slug);
  fs.mkdirSync(dir, { recursive: true });
  // stable order: name, then a numeric prefix so ingest sorts predictably
  const sorted = entries.slice().sort((a, b) => a.name.localeCompare(b.name));
  const alts = [];
  sorted.forEach((e, i) => {
    const dest = `${String(i + 1).padStart(2, "0")}-${clean(e.name)}.jpg`;
    fs.copyFileSync(path.join(RAW, e.file), path.join(dir, dest));
    alts.push(e.alt);
    copies++;
  });
  fs.writeFileSync(path.join(dir, "alt.txt"), alts.join("\n") + "\n");
  console.log(`${slug}: ${sorted.length} image(s)`);
}

console.log(`\n${copies} files placed under assets/flow-in/`);
