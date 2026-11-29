import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Butterflies @ Work: handmade beadwork, custom pieces and nails";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OgImage() {
  // The owner's logo butterfly, embedded so the share card carries the real brand mark.
  const mark = `data:image/png;base64,${fs.readFileSync(path.join(process.cwd(), "public/images/brand/butterfly-mark.png")).toString("base64")}`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "#FFFBF7", color: "#2B2320", fontFamily: "sans-serif" }}>
        <img src={mark} width={240} height={189} alt="" />
        <div style={{ fontSize: 84, fontWeight: 700, marginTop: 24 }}>Butterflies @ Work</div>
        <div style={{ fontSize: 38, color: "#6B5D57", marginTop: 16 }}>Handmade beadwork · Custom pieces · Nails in Johannesburg</div>
        <div style={{ fontSize: 28, color: "#A3445C", marginTop: 48 }}>Little details, made to take flight.</div>
      </div>
    ),
    size,
  );
}
