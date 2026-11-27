import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // AVIF first (roughly half the bytes of JPEG for the owner's photos), WebP fallback.
  // q60 is used only for each page's first (LCP) photo: half the bytes, visually the same at these sizes.
  images: { formats: ["image/avif", "image/webp"], qualities: [60, 75] },
};

export default nextConfig;
