import { notFound } from "next/navigation";
import { keystaticEnabled } from "@/lib/utils";
import KeystaticApp from "./KeystaticApp";

/**
 * The Keystatic editor is only reachable when the GitHub app is actually connected.
 * In every other deployment it should look like it does not exist — a friendly "not
 * connected" page still advertises an admin surface and gets crawled by scanners.
 * The owner edits content at /admin/content instead.
 */
export default async function Page() {
  if (!keystaticEnabled) notFound();
  return <KeystaticApp />;
}
