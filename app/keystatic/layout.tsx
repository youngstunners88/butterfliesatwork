export const metadata = { title: "Content editor", robots: { index: false, follow: false } };

export default async function KeystaticLayout({ children }: { children: React.ReactNode }) {
  return <div className="fixed inset-0 z-[60] overflow-auto bg-white">{children}</div>;
}
