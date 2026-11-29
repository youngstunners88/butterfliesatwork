import { RevealObserver } from "@/components/brand/RevealObserver";
import { ButterflyCursor } from "@/components/brand/ButterflyCursor";
import { ButterflyAssistant } from "@/components/chat/ButterflyAssistant";
import { HostBadgeOffset } from "@/components/layout/HostBadgeOffset";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { WhatsAppFab } from "@/components/layout/WhatsAppFab";
import { getSettings } from "@/lib/content";

// Owner edits live in blob storage, so these pages must read at request time.
export const dynamic = "force-dynamic";

/**
 * Everything the public site wears: header, footer, WhatsApp button, the butterfly assistant.
 * The owner's dashboard lives outside this group, so /admin gets a clean screen of its own.
 */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const settings = (await getSettings());
  const contact = { whatsapp: settings.whatsapp, whatsappLink: settings.whatsappLink };
  return (
    <>
      <SiteHeader businessName={settings.businessName} />
      <main id="main">{children}</main>
      <SiteFooter settings={settings} />
      <WhatsAppFab contact={contact} />
      <ButterflyAssistant contact={contact} />
      <RevealObserver />
      <HostBadgeOffset />
      <ButterflyCursor />
    </>
  );
}
