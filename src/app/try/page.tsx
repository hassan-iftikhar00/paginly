import type { Metadata } from "next";
import Link from "next/link";
import { TryFlow } from "@/components/try/TryFlow";
import { product } from "@/config/product";

export const metadata: Metadata = {
  title: `Try it with your own PDF | ${product.name}`,
  description: "Upload one PDF and ask it questions. Every answer shows the page it came from.",
  robots: { index: false, follow: false },
};

export default function TryPage() {
  return (
    <div className="min-h-dvh bg-brand-mist">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5" aria-label={`${product.name}, back to the demo`}>
            <span aria-hidden className="grid size-8 place-items-center rounded-lg bg-brand font-display text-[18px] font-semibold text-white">
              {product.name[0]}
            </span>
            <span className="font-display text-[19px] font-semibold tracking-[-0.01em]">{product.name}</span>
          </Link>
          <Link href="/" className="inline-flex min-h-10 items-center text-[15px] font-semibold text-brand underline-offset-2 hover:underline">
            Back to the clinic demo
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-5 py-10 sm:px-8 sm:py-14">
        <div className="max-w-2xl">
          <h1 className="font-display text-[clamp(2rem,5vw,3.2rem)] font-semibold leading-[1.05] tracking-[-0.02em] text-balance">
            Try it with your own PDF
          </h1>
          <p className="mt-4 text-[17px] leading-relaxed text-muted">
            Upload one PDF, then ask it questions. Each answer shows the file and page it came from. If the
            answer is not in your document, the assistant says it does not know.
          </p>
        </div>
        <TryFlow />
      </main>

      <footer className="mx-auto w-full max-w-5xl px-5 pb-10 text-[13px] text-muted sm:px-8">
        {product.name} is a product by{" "}
        <a href={product.poweredBy.url} target="_blank" rel="noopener noreferrer" className="font-medium text-ink underline-offset-2 hover:underline">
          {product.poweredBy.label}
        </a>
        .
      </footer>
    </div>
  );
}
