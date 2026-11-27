"use client";

// Opens the chat widget, optionally with a question already sent. The widget script loads
// after the page, so if it is not ready yet we wait for its "ready" event.
export function AskButton({
  question,
  className,
  children,
}: {
  question?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const run = () => {
    const act = () => {
      if (question) window.Paginly?.ask(question);
      else window.Paginly?.open();
    };
    if (window.Paginly) act();
    else document.addEventListener("paginly:ready", act, { once: true });
  };
  return (
    <button type="button" onClick={run} className={className}>
      {children}
    </button>
  );
}
