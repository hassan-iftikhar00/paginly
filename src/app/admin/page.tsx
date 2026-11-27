import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { logoutAction } from "@/app/admin/actions";
import { CopyButton } from "@/components/landing/CopyButton";
import { Documents } from "@/components/admin/Documents";
import { LoginForm } from "@/components/admin/LoginForm";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { product } from "@/config/product";
import { getBusiness, listBusinesses, listDocuments } from "@/lib/admin";
import { isAdmin } from "@/lib/admin-auth";
import { getEnv } from "@/lib/env";

export const metadata: Metadata = {
  title: `Admin | ${product.name}`,
  robots: { index: false, follow: false },
};

// Reading a PDF and building its index can take a while on a long file.
export const maxDuration = 60;

const card = "rounded-3xl border border-line bg-white p-5 sm:p-8";

function Wordmark() {
  return (
    <span className="flex items-center gap-2.5">
      <span aria-hidden className="grid size-8 place-items-center rounded-lg bg-brand font-display text-[18px] font-semibold text-white">
        {product.name[0]}
      </span>
      <span className="font-display text-[19px] font-semibold tracking-[-0.01em]">{product.name}</span>
      <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[13px] font-semibold text-brand-deep">Admin</span>
    </span>
  );
}

export default function AdminPage({ searchParams }: PageProps<"/admin">) {
  return (
    <div className="min-h-dvh bg-brand-mist">
      <Suspense
        fallback={
          <div className="grid min-h-dvh place-items-center text-[15px] text-muted" role="status">
            Loading...
          </div>
        }
      >
        <AdminBody searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function AdminBody({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  if (!(await isAdmin())) {
    return (
      <main className="mx-auto grid min-h-dvh w-full max-w-md content-center px-5 py-10">
        <Wordmark />
        <div className={`${card} mt-6`}>
          <h1 className="font-display text-[1.7rem] font-semibold leading-tight tracking-[-0.015em]">Sign in</h1>
          <p className="mt-2 text-[16px] leading-relaxed text-muted">
            Enter the admin password to manage documents and chat settings.
          </p>
          <LoginForm />
        </div>
      </main>
    );
  }

  const params = await searchParams;
  const wanted = typeof params.t === "string" ? params.t : undefined;
  const businesses = await listBusinesses();
  const picked = businesses.find((b) => b.slug === wanted) ?? businesses[0];
  const business = picked ? await getBusiness(picked.id) : null;

  return (
    <>
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-16 w-full max-w-4xl items-center justify-between gap-4 px-5 sm:px-8">
          <Wordmark />
          <form action={logoutAction}>
            <button
              type="submit"
              className="min-h-10 rounded-full border border-line bg-white px-4 text-[14px] font-semibold transition-colors hover:bg-brand-mist"
            >
              Sign out
            </button>
          </form>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-5 py-8 sm:px-8 sm:py-12">
        {!business ? (
          <p className={card}>No business found. Run `npm run seed` to create the demo clinic.</p>
        ) : (
          <BusinessView business={business} others={businesses} />
        )}
      </main>
    </>
  );
}

async function BusinessView({
  business,
  others,
}: {
  business: NonNullable<Awaited<ReturnType<typeof getBusiness>>>;
  others: Awaited<ReturnType<typeof listBusinesses>>;
}) {
  const documents = await listDocuments(business.id);
  const snippet = `<script src="${getEnv().SITE_URL}/widget.js" data-key="${business.widget_key}" async></script>`;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      {others.length > 1 && (
        <nav aria-label="Businesses" className="flex flex-wrap gap-2">
          {others.map((b) => (
            <Link
              key={b.id}
              href={`/admin?t=${b.slug}`}
              aria-current={b.id === business.id ? "page" : undefined}
              className={`inline-flex min-h-10 items-center rounded-full border px-4 text-[14px] font-semibold transition-colors ${
                b.id === business.id ? "border-brand bg-brand text-white" : "border-line bg-white hover:bg-brand-soft"
              }`}
            >
              {b.name}
            </Link>
          ))}
        </nav>
      )}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-[clamp(1.7rem,4vw,2.4rem)] font-semibold leading-tight tracking-[-0.02em]">
          {business.name}
        </h1>
        <a
          href={`/embed/${business.widget_key}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-10 items-center text-[15px] font-semibold text-brand underline-offset-2 hover:underline"
        >
          Open the chat in a new tab
        </a>
      </div>

      <section className={card} aria-labelledby="docs-h">
        <h2 id="docs-h" className="font-display text-[1.3rem] font-semibold tracking-[-0.01em]">
          Documents
        </h2>
        <p className="mb-5 mt-1 text-[15px] leading-relaxed text-muted">
          The assistant answers only from these files. Removing one deletes its search index right away.
        </p>
        <Documents tenantId={business.id} documents={documents} />
      </section>

      <section className={card} aria-labelledby="settings-h">
        <h2 id="settings-h" className="font-display text-[1.3rem] font-semibold tracking-[-0.01em]">
          Chat settings
        </h2>
        <p className="mb-5 mt-1 text-[15px] leading-relaxed text-muted">How the chat looks and what it says.</p>
        <SettingsForm
          key={business.id}
          values={{
            id: business.id,
            name: business.name,
            brand_color: business.brand_color,
            welcome_message: business.welcome_message,
            fallback_text: business.fallback_text,
            suggested_questions: business.suggested_questions ?? [],
          }}
        />
      </section>

      <section className={card} aria-labelledby="install-h">
        <h2 id="install-h" className="font-display text-[1.3rem] font-semibold tracking-[-0.01em]">
          Install on a website
        </h2>
        <p className="mb-4 mt-1 text-[15px] leading-relaxed text-muted">
          Paste this line before the closing body tag of any page. It works on any site, with no other setup.
        </p>
        <div className="overflow-hidden rounded-2xl bg-[#0b1f1d]">
          <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5">
            <span className="text-[13px] text-[#9fcdc6]">HTML</span>
            <CopyButton text={snippet} />
          </div>
          <pre className="overflow-x-auto px-4 py-4 font-mono text-[13.5px] leading-relaxed text-[#d9f2ee]">
            <code>{snippet}</code>
          </pre>
        </div>
      </section>
    </div>
  );
}
