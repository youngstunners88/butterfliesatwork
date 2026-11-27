import { ImageResponse } from "next/og";

export const alt = "Butterflies @ Work: handmade beadwork, custom pieces and nails";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "#FFFBF7", color: "#2B2320", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", gap: 14 }}>
          {["#A3445C", "#D9A441", "#52705F", "#F3DFE3", "#A3445C", "#D9A441", "#52705F"].map((c, i) => (
            <div key={i} style={{ width: 26, height: 26, borderRadius: 13, background: c }} />
          ))}
        </div>
        <div style={{ fontSize: 84, fontWeight: 700, marginTop: 40 }}>Butterflies @ Work</div>
        <div style={{ fontSize: 38, color: "#6B5D57", marginTop: 16 }}>Handmade beadwork · Custom pieces · Nails in Johannesburg</div>
        <div style={{ fontSize: 28, color: "#A3445C", marginTop: 48 }}>Little details, made to take flight.</div>
      </div>
    ),
    size,
  );
}
