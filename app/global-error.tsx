"use client";

/**
 * Last-resort boundary for errors in the root layout itself. Must render its own <html>/<body>
 * because it replaces the root layout. Inline styles only — globals.css may not have loaded.
 */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en-ZA">
      <body className="global-error-body">
        <div className="global-error-wrap">
          <h1>Something went wrong</h1>
          <p className="global-error-text">
            The shop hit an unexpected error. Please try again, or message us on WhatsApp and we’ll help.
          </p>
          <button type="button" onClick={reset} className="global-error-button">
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
