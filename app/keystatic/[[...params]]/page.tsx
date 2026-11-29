import { keystaticEnabled } from "@/lib/utils";
import KeystaticApp from "./KeystaticApp";

export default async function Page() {
  if (!keystaticEnabled) {
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <h1 className="text-3xl font-semibold">Content editor not connected yet</h1>
        <p className="mt-4 text-muted">
          The online editor needs its GitHub connection before it can save changes on the live site. Until then, content is updated by your developer. See README → Deploy.
        </p>
      </div>
    );
  }
  return <KeystaticApp />;
}
