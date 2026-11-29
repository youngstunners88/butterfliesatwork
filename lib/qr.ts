import "server-only";
import QRCode from "qrcode";

/**
 * QR codes are generated inline as SVG: no image request, no third-party service,
 * and they stay sharp at any size.
 *
 * What the QR encodes matters. We do NOT pretend to be a bank: the code opens the
 * customer's own payment page, which carries the bank details and a copy button for
 * the reference. Scanning with a phone camera on a laptop is the "scan to pay" flow.
 */
export async function qrSvg(text: string, { size = 220, dark = "#2b2320", light = "#ffffff" } = {}) {
  return QRCode.toString(text, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 1,
    width: size,
    color: { dark, light },
  });
}

/** Upgrades cleanly to a real PSP QR later: if a merchant QR image is configured, use it. */
export const hasMerchantQr = () => !!process.env.BAW_MERCHANT_QR;
