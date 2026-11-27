/**
 * Owner editing UI at /keystatic. It reads and writes the SAME JSON files in content/ and photos in public/images/.
 * Local dev: storage "local" (edits files on disk). Production: GitHub mode (edits commit to the repo, Vercel redeploys).
 * Field rules mirror lib/content/schema.ts. If you change one, change the other.
 */
import { collection, config, fields, singleton } from "@keystatic/core";

const isProd = process.env.NODE_ENV === "production" && !!process.env.NEXT_PUBLIC_KEYSTATIC_GITHUB_APP_SLUG;
const alt = (label = "Describe the photo (for screen readers + Google)") =>
  fields.text({ label, validation: { length: { min: 8 } } });

export default config({
  storage: isProd ? { kind: "github", repo: { owner: "OWNER", name: "butterflies-at-work" } } : { kind: "local" },
  ui: {
    brand: { name: "Butterflies @ Work" },
    navigation: { Shop: ["products"], Nails: ["nailServices"], Gallery: ["gallery"], "Site text": ["settings", "home", "about", "testimonials"] },
  },
  singletons: {
    settings: singleton({
      label: "Contact & service areas",
      path: "content/settings",
      format: { data: "json" },
      schema: {
        businessName: fields.text({ label: "Business name" }),
        tagline: fields.text({ label: "Tagline" }),
        whatsapp: fields.text({ label: "WhatsApp number", description: "Digits only, starting with 27, e.g. 27821234567", validation: { length: { min: 10, max: 15 } } }),
        whatsappIsPlaceholder: fields.checkbox({ label: "Number above is still a placeholder", defaultValue: false }),
        email: fields.text({ label: "Email that receives orders & bookings" }),
        instagram: fields.url({ label: "Instagram link" }),
        facebook: fields.url({ label: "Facebook link" }),
        tiktok: fields.url({ label: "TikTok link" }),
        nailArea: fields.text({ label: "Nail area: short line" }),
        nailAreaDetail: fields.text({ label: "Nail area: full explanation", multiline: true }),
        courierRule: fields.text({ label: "Courier: short line" }),
        courierDetail: fields.text({ label: "Courier: full explanation", multiline: true }),
        responsePromise: fields.text({ label: "How fast you reply" }),
        bookingHours: fields.text({ label: "Booking hours" }),
        timeWindows: fields.array(fields.text({ label: "Time slot" }), { label: "Time slots customers can choose", itemLabel: (p) => p.value }),
      },
    }),
    home: singleton({
      label: "Home page",
      path: "content/home",
      format: { data: "json" },
      schema: {
        heroHeadline: fields.text({ label: "Big headline" }),
        heroSub: fields.text({ label: "Sub-headline", multiline: true }),
        heroImage: fields.image({ label: "Hero photo", directory: "public/images/brand", publicPath: "/images/brand/" }),
        heroImageAlt: alt(),
        featuredProducts: fields.array(fields.text({ label: "Product file name (e.g. sunset-stack)" }), { label: "Featured products", itemLabel: (p) => p.value }),
        featuredServices: fields.array(fields.text({ label: "Service code (e.g. gel-overlay)" }), { label: "Featured nail services", itemLabel: (p) => p.value }),
      },
    }),
    about: singleton({
      label: "About page",
      path: "content/about",
      format: { data: "json" },
      schema: {
        headline: fields.text({ label: "Headline" }),
        story: fields.array(fields.text({ label: "Paragraph", multiline: true }), { label: "Our story", itemLabel: (p) => p.value.slice(0, 50) }),
        founders: fields.text({ label: "Founders (one short line)" }),
        values: fields.array(fields.object({ title: fields.text({ label: "Title" }), text: fields.text({ label: "Text", multiline: true }) }), { label: "What we stand for", itemLabel: (p) => p.fields.title.value }),
      },
    }),
    testimonials: singleton({
      label: "Testimonials",
      path: "content/testimonials",
      format: { data: "json" },
      schema: {
        items: fields.array(
          fields.object({ quote: fields.text({ label: "Quote", multiline: true }), name: fields.text({ label: "First name" }), context: fields.text({ label: "e.g. Bridal set, Randburg" }) }),
          { label: "Testimonials (only with the customer's permission)", itemLabel: (p) => p.fields.name.value },
        ),
      },
    }),
    nailServices: singleton({
      label: "Nail services & prices",
      path: "content/nail-services",
      format: { data: "json" },
      schema: {
        services: fields.array(
          fields.object({
            slug: fields.text({ label: "Code (lowercase-with-dashes, don't change once live)" }),
            name: fields.text({ label: "Service name" }),
            price: fields.number({ label: "Price (Rand, numbers only)", validation: { min: 0, isRequired: true } }),
            priceFrom: fields.checkbox({ label: 'Show as "From R…"' }),
            durationMins: fields.integer({ label: "Duration (minutes)", validation: { min: 5, isRequired: true } }),
            summary: fields.text({ label: "Short description", multiline: true }),
            image: fields.image({ label: "Photo", directory: "public/images/nails", publicPath: "/images/nails/" }),
            imageAlt: alt(),
            featured: fields.checkbox({ label: "Show on home page" }),
          }),
          { label: "Services", itemLabel: (p) => `${p.fields.name.value} · R${p.fields.price.value ?? ""}` },
        ),
      },
    }),
  },
  collections: {
    products: collection({
      label: "Products (beaded + custom)",
      path: "content/products/*",
      slugField: "name",
      format: { data: "json" },
      schema: {
        name: fields.slug({ name: { label: "Product name" } }),
        category: fields.select({ label: "Section", options: [{ label: "Beaded Crafts", value: "beaded" }, { label: "Custom Orders", value: "custom" }], defaultValue: "beaded" }),
        price: fields.number({ label: "Price (Rand, numbers only)", validation: { min: 0, isRequired: true } }),
        priceFrom: fields.checkbox({ label: 'Show as "From R…"' }),
        summary: fields.text({ label: "One-line description" }),
        details: fields.text({ label: "More details", multiline: true }),
        images: fields.array(
          fields.object({ src: fields.image({ label: "Photo", directory: "public/images/products", publicPath: "/images/products/" }), alt: alt() }),
          { label: "Photos (first one is the main photo)", itemLabel: (p) => p.fields.alt.value || "Photo", validation: { length: { min: 1 } } },
        ),
        options: fields.array(
          fields.object({ name: fields.text({ label: "Option name (e.g. Size)" }), values: fields.array(fields.text({ label: "Choice" }), { label: "Choices", itemLabel: (p) => p.value }) }),
          { label: "Options", itemLabel: (p) => p.fields.name.value },
        ),
        leadTime: fields.text({ label: "Make time (e.g. Made to order in 3–5 days)" }),
        available: fields.checkbox({ label: "Available to order", defaultValue: true }),
        featured: fields.checkbox({ label: "Feature on home page" }),
        sort: fields.integer({ label: "Order on page (lower = first)", defaultValue: 100 }),
      },
    }),
    gallery: collection({
      label: "Gallery photos",
      path: "content/gallery/*",
      slugField: "title",
      format: { data: "json" },
      schema: {
        title: fields.slug({ name: { label: "Title (internal)" } }),
        image: fields.image({ label: "Photo", directory: "public/images/gallery", publicPath: "/images/gallery/" }),
        alt: alt(),
        caption: fields.text({ label: "Caption (short)", validation: { length: { max: 120 } } }),
        category: fields.select({
          label: "Filter",
          options: [{ label: "Beaded", value: "beaded" }, { label: "Custom", value: "custom" }, { label: "Nails", value: "nails" }, { label: "Events & Collabs", value: "events" }],
          defaultValue: "beaded",
        }),
        date: fields.date({ label: "Date" }),
        consentOnFile: fields.checkbox({ label: "We have written consent for everyone/everything identifiable in this photo", description: "Unticked photos are NOT shown on the site.", defaultValue: false }),
        sort: fields.integer({ label: "Order (lower = first)", defaultValue: 100 }),
      },
    }),
  },
});
