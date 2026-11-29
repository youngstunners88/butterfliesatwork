import "server-only";

/**
 * Payment details live ONLY in environment variables, never in the repo, never in a page's
 * source, never in a client bundle. They reach the browser once, on the customer's own
 * pay page, and only while the order is unpaid.
 *
 * Set them with `pnpm secrets` (see docs/05-payments-and-secrets.md).
 */
export type BankDetails = {
  accountName: string;
  bankName: string;
  accountNumber: string;
  branchCode: string;
  accountType: string;
  /** Optional: PayShap / SnapScan / Zapper handle, shown as "or scan to pay". */
  payShap: string;
  /** Optional: a hosted merchant QR image the owner already has. */
  merchantQr: string;
};

const read = (k: string) => (process.env[k] ?? "").trim();

export function getBankDetails(): BankDetails | null {
  const details: BankDetails = {
    accountName: read("BAW_BANK_ACCOUNT_NAME"),
    bankName: read("BAW_BANK_NAME"),
    accountNumber: read("BAW_BANK_ACCOUNT_NUMBER"),
    branchCode: read("BAW_BANK_BRANCH_CODE"),
    accountType: read("BAW_BANK_ACCOUNT_TYPE") || "Savings",
    payShap: read("BAW_PAYSHAP_ID"),
    merchantQr: read("BAW_MERCHANT_QR"),
  };
  // A pay page without these is worse than no pay page: fall back to WhatsApp.
  if (!details.accountName || !details.bankName || !details.accountNumber || !details.branchCode) return null;
  return details;
}

export const paymentsConfigured = () => getBankDetails() !== null;

/** What the customer must use as their EFT reference. Matches the order id exactly. */
export const paymentReference = (orderId: string) => orderId;

/** E.164-free, spaces stripped, digits only - the way a bank app expects a number. */
export const digitsOnly = (v: string) => v.replace(/\s+/g, "");
