import { ButtonLink, Container } from "@/components/ui";

export default async function NotFound() {
  return (
    <Container className="max-w-xl py-24 text-center">
      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-gold-text">404</p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight">This page has fluttered off</h1>
      <p className="mt-4 text-lg text-muted">Let&apos;s get you back to something beautiful.</p>
      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        <ButtonLink href="/beaded-crafts">Shop beadwork</ButtonLink>
        <ButtonLink href="/nails" variant="secondary">Book nails</ButtonLink>
      </div>
    </Container>
  );
}
