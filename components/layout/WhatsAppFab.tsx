"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { whatsappHref } from "@/lib/utils";

type Contact = { whatsapp: string; whatsappLink: string };

const PAGE_CONTEXT: [string, string][] = [
  ["/nails/book", "booking a nail appointment"],
  ["/nails", "your nail services"],
  ["/custom-orders", "a custom piece"],
  ["/beaded-crafts", "your beaded crafts"],
  ["/order", "placing an order"],
  ["/our-work", "something I saw in your gallery"],
];

function titleFromSlug(slug: string) {
  return slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function Fab({ contact }: { contact: Contact }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const productSlug = pathname.match(/^\/beaded-crafts\/([^/]+)/)?.[1] ?? params.get("item");
  const service = params.get("service");
  const topic = productSlug
    ? `the ${titleFromSlug(productSlug)}`
    : service
      ? `a ${titleFromSlug(service)} appointment`
      : (PAGE_CONTEXT.find(([p]) => pathname.startsWith(p))?.[1] ?? "your handmade pieces and nail services");
  const href = whatsappHref(contact, `Hi Butterflies @ Work! I'm interested in ${topic}.`);

  return (
    <aside aria-label="Quick contact">
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp (opens WhatsApp)"
      style={{ bottom: "calc(max(1rem, env(safe-area-inset-bottom)) + var(--badge-h, 0px))" }}
      className="fixed right-4 z-40 inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#1F7A4D] text-white shadow-[var(--shadow-lift)] transition-transform hover:scale-105 sm:right-6 sm:h-auto sm:w-auto sm:gap-2 sm:px-5 sm:py-3.5"
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden="true">
        <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2c.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
      </svg>
      <span className="sr-only font-semibold sm:not-sr-only">WhatsApp us</span>
    </a>
    </aside>
  );
}

export function WhatsAppFab({ contact }: { contact: Contact }) {
  return (
    <Suspense fallback={null}>
      <Fab contact={contact} />
    </Suspense>
  );
}
