"use client";

/**
 * Last-resort boundary for errors in the root layout itself. Must render its own <html>/<body>
 * because it replaces the root layout. Inline styles only — globals.css may not have loaded.
 */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en-ZA">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#fffbf7", color: "#3a2f2a" }}>
        <div style={{ maxWidth: "32rem", margin: "0 auto", padding: "4rem 1.25rem", textAlign: "center" }}>
          <h1 style={{ fontSize: "1.5rem" }}>Something went wrong</h1>
          <p style={{ color: "#6b5d57", lineHeight: 1.6 }}>
            The shop hit an unexpected error. Please try again, or message us on WhatsApp and we’ll help.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{ marginTop: "1.5rem", minHeight: "2.75rem", padding: "0 1.5rem", borderRadius: "9999px", border: 0, background: "#e8a0b4", color: "#fff", fontWeight: 600, cursor: "pointer" }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
