import "server-only";
import { store } from "@/lib/orders/store";

/**
 * Owner connector settings (Google Sheets mirror, tracking template).
 *
 * Deliberately NOT a "use server" module: anything exported from an action file becomes a
 * public endpoint. The checkout flow needs to read this without an admin session, so the
 * reader lives here and the admin page imports it directly.
 */
export type ConnectorSettings = { sheetsUrl: string; accountEmail: string; courierName: string; trackingTemplate: string };

export const CONNECTORS_KEY = "connectors/settings";

const EMPTY: ConnectorSettings = { sheetsUrl: "", accountEmail: "", courierName: "", trackingTemplate: "" };

export async function readConnectorSettings(): Promise<ConnectorSettings> {
  const raw = await (await store()).get(CONNECTORS_KEY);
  if (!raw) return EMPTY;
  try {
    const p = JSON.parse(raw) as Partial<ConnectorSettings>;
    return {
      sheetsUrl: typeof p.sheetsUrl === "string" ? p.sheetsUrl : "",
      accountEmail: typeof p.accountEmail === "string" ? p.accountEmail : "",
      courierName: typeof p.courierName === "string" ? p.courierName : "",
      trackingTemplate: typeof p.trackingTemplate === "string" ? p.trackingTemplate : "",
    };
  } catch {
    return EMPTY;
  }
}
