import Link from "next/link";
import { getEnv } from "@/lib/env";
import { getDemoWidgetKey } from "@/lib/demo";
import { AskButton } from "@/components/landing/AskButton";
import { CopyButton } from "@/components/landing/CopyButton";
import { HeroArt, LogoMark } from "@/components/landing/Brand";

const PHONE = "(555) 010-0142";
const PHONE_HREF = "tel:+15550100142";
const EMAIL = "hello@brightsidedental.example";

const wrap = "mx-auto w-full max-w-6xl px-5 sm:px-8";
const h2 =
  "font-display text-[clamp(1.9rem,4.2vw,2.9rem)] font-semibold leading-[1.08] tracking-[-0.02em] text-balance";
const btnPrimary =
  "inline-flex min-h-12 items-center justify-center rounded-full bg-brand px-6 text-[16px] font-semibold text-white transition-colors hover:bg-brand-deep";
const btnGhost =
  "inline-flex min-h-12 items-center justify-center rounded-full border-2 border-brand/30 bg-white px-6 text-[16px] font-semibold text-brand transition-colors hover:border-brand hover:bg-brand-mist";

export function DemoBar() {
  return (
    <div className="border-b border-[#f0d9a8] bg-sun-soft text-ink">
      <div className={`${wrap} flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-[14px] leading-snug`}>
        <p>
          <strong className="font-bold">Demo with sample data.</strong>{" "}
          <span className="text-ink/85">Brightside Dental is a made-up clinic that shows Paginly at work.</span>
        </p>
        <Link href="/try" className="inline-block py-1 font-semibold underline underline-offset-2 hover:text-brand-deep sm:ml-auto">
          Try it with your own PDF
        </Link>
      </div>
    </div>
  );
}

export function SiteNav() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white">
      <div className={`${wrap} flex h-16 items-center gap-4 sm:gap-6`}>
        <a href="#top" className="flex items-center gap-2.5" aria-label="Brightside Dental, home">
          <LogoMark />
          <span className="whitespace-nowrap font-display text-[18px] font-semibold tracking-[-0.01em] sm:text-[19px]">Brightside Dental</span>
        </a>
        <nav aria-label="Main" className="ml-auto hidden items-center gap-7 text-[15px] font-medium md:flex">
          <a href="#services" className="text-muted transition-colors hover:text-ink">Services</a>
          <a href="#first-visit" className="text-muted transition-colors hover:text-ink">First visit</a>
          <a href="#faq" className="text-muted transition-colors hover:text-ink">Questions</a>
          <a href="#contact" className="text-muted transition-colors hover:text-ink">Contact</a>
        </nav>
        <a href={PHONE_HREF} className={`${btnPrimary} ml-auto min-h-10 whitespace-nowrap px-4 text-[15px] md:ml-0`}>
          <span className="sm:hidden">Call us</span>
          <span className="hidden sm:inline">Call {PHONE}</span>
        </a>
      </div>
    </header>
  );
}

const CHIPS = [
  "How much is a cleaning?",
  "Are you open on Saturday?",
  "Do you take Northwind Dental PPO?",
  "Do you offer implants?",
];

export function Hero() {
  return (
    <section id="top" className="overflow-hidden">
      <div className={`${wrap} grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16 lg:py-24`}>
        <div>
          <h1
            className="rise font-display text-[clamp(2.6rem,7vw,4.4rem)] font-semibold leading-[1.02] tracking-[-0.03em] text-balance"
            style={{ "--i": 0 } as React.CSSProperties}
          >
            Gentle dental care for the whole family.
          </h1>
          <p
            className="rise mt-5 max-w-[34rem] text-[18px] leading-relaxed text-muted sm:text-[19px]"
            style={{ "--i": 1 } as React.CSSProperties}
          >
            Check-ups, fillings, whitening and same-day emergency visits in Fairview. New patients are always welcome.
          </p>
          <div className="rise mt-8 flex flex-wrap gap-3" style={{ "--i": 2 } as React.CSSProperties}>
            <a href={PHONE_HREF} className={btnPrimary}>
              Call {PHONE}
            </a>
            <AskButton className={btnGhost}>Ask our assistant</AskButton>
          </div>
          <div className="rise mt-9" style={{ "--i": 3 } as React.CSSProperties}>
            <p className="mb-3 text-[14px] font-medium text-muted">Not sure where to start? Try asking:</p>
            <ul className="flex flex-wrap gap-2">
              {CHIPS.map((q) => (
                <li key={q}>
                  <AskButton
                    question={q}
                    className="rounded-full border border-line bg-brand-mist px-4 py-2.5 text-left text-[14.5px] font-medium leading-snug transition-colors hover:border-brand hover:bg-brand-soft"
                  >
                    {q}
                  </AskButton>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="mx-auto w-full max-w-[440px] lg:ml-auto lg:max-w-[500px]">
          <HeroArt />
        </div>
      </div>
    </section>
  );
}

export function InfoBand() {
  return (
    <section className="bg-brand-deep text-white" data-on-dark>
      <div className={`${wrap} grid gap-px py-2 lg:grid-cols-3`}>
        <div className="py-8 lg:pr-10">
          <h2 className="font-display text-[22px] font-semibold">Opening hours</h2>
          <dl className="mt-4 space-y-1.5 text-[16px] text-[#c4e3de]">
            <div className="flex justify-between gap-4">
              <dt>Monday to Thursday</dt>
              <dd className="tabular-nums text-white">8:00am to 5:30pm</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt>Friday</dt>
              <dd className="tabular-nums text-white">8:00am to 2:00pm</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt>Saturday</dt>
              <dd className="text-right tabular-nums text-white">9:00am to 1:00pm</dd>
            </div>
            <p className="text-[14px] text-[#9fcdc6]">First and third Saturday of each month. Closed Sundays.</p>
          </dl>
        </div>
        <div className="border-t border-white/15 py-8 lg:border-l lg:border-t-0 lg:px-10">
          <h2 className="font-display text-[22px] font-semibold">Find us</h2>
          <address className="mt-4 text-[16px] not-italic leading-relaxed text-[#c4e3de]">
            <span className="text-white">214 Linden Street, Suite 3</span>
            <br />
            Fairview
            <br />
            <span className="text-[14px] text-[#9fcdc6]">Ground floor entrance with a step-free ramp.</span>
          </address>
        </div>
        <div className="border-t border-white/15 py-8 lg:border-l lg:border-t-0 lg:pl-10">
          <h2 className="font-display text-[22px] font-semibold">Toothache or a broken tooth?</h2>
          <p className="mt-4 text-[16px] leading-relaxed text-[#c4e3de]">
            Call <a href={PHONE_HREF} className="font-semibold text-white underline underline-offset-2">{PHONE}</a> and we
            will see you the same day where we can. After hours, call{" "}
            <a href="tel:+15550100199" className="font-semibold text-white underline underline-offset-2">(555) 010-0199</a>.
          </p>
        </div>
      </div>
    </section>
  );
}

const SERVICES: { name: string; text: string; price: string; note?: string }[] = [
  { name: "Check-up and cleaning", text: "Exam, cleaning and digital X-rays. About 60 minutes.", price: "$75", note: "exam" },
  { name: "Fillings", text: "Tooth-colored composite, usually done in one visit.", price: "$150" },
  { name: "Crowns", text: "Porcelain, made in two visits about two weeks apart.", price: "$1,150" },
  { name: "Root canals", text: "Keep the tooth you have. Front teeth, premolars and molars.", price: "$780" },
  { name: "Teeth whitening", text: "In the chair in 60 minutes, or custom trays for home.", price: "$180" },
  { name: "Children's dentistry", text: "Gentle first visits, from the first birthday.", price: "$80", note: "cleaning" },
  { name: "Emergency visits", text: "Seen the same day wherever we can.", price: "$95", note: "exam" },
];

export function Services() {
  return (
    <section id="services" className="bg-white">
      <div className={`${wrap} grid gap-10 py-20 sm:py-24 lg:grid-cols-[5fr_7fr] lg:gap-16 lg:py-28`}>
        <div className="lg:sticky lg:top-28 lg:self-start">
          <h2 className={h2}>Services and prices, in plain view.</h2>
          <p className="mt-5 max-w-md text-[17px] leading-relaxed text-muted">
            These are our fees for patients without insurance. With insurance you often pay less, and we always give you
            a written estimate before any treatment starts.
          </p>
          <AskButton question="What does a filling cost?" className={`${btnGhost} mt-7`}>
            Ask about a price
          </AskButton>
        </div>
        <ul className="border-b border-line">
          {SERVICES.map((s) => (
            <li
              key={s.name}
              className="flex items-baseline justify-between gap-5 border-t border-line py-5 transition-colors hover:bg-brand-mist sm:px-3"
            >
              <div className="min-w-0">
                <h3 className="font-display text-[21px] font-semibold leading-snug tracking-[-0.01em]">{s.name}</h3>
                <p className="mt-1 text-[16px] leading-relaxed text-muted">{s.text}</p>
              </div>
              <p className="shrink-0 text-right">
                <span className="block text-[12.5px] leading-none text-muted">from{s.note ? ` (${s.note})` : ""}</span>
                <span className="mt-1 block font-display text-[22px] font-semibold tabular-nums text-brand">{s.price}</span>
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const TEAM = [
  { name: "Dr. Maya Okafor", role: "Principal dentist", text: "Leads the practice and performs root canals.", tint: "bg-brand-soft" },
  { name: "Dr. Daniel Reyes", role: "Associate dentist", text: "Sees new and returning patients for exams and treatment.", tint: "bg-sun-soft" },
  { name: "Priya Nair", role: "Lead hygienist", text: "Cleanings and preventive care for adults and children.", tint: "bg-[#cdeae5]" },
];

function initials(name: string) {
  return name
    .replace(/^Dr\.\s*/, "")
    .split(" ")
    .map((p) => p[0])
    .join("");
}

export function Team() {
  return (
    <section className="bg-brand-mist">
      <div className={`${wrap} py-20 sm:py-24`}>
        <h2 className={`${h2} max-w-xl`}>A small team that knows your name.</h2>
        <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-muted">
          Our team speaks English and Spanish. Tom Whitfield, our office manager, is the person to talk to about
          estimates or feedback.
        </p>
        <ul className="mt-12 grid gap-10 sm:grid-cols-3 sm:gap-8">
          {TEAM.map((p) => (
            <li key={p.name}>
              <div
                aria-hidden
                className={`grid size-20 place-items-center rounded-full font-display text-[26px] font-semibold text-brand-deep ${p.tint}`}
              >
                {initials(p.name)}
              </div>
              <h3 className="mt-5 font-display text-[22px] font-semibold leading-tight">{p.name}</h3>
              <p className="mt-1 text-[15px] font-semibold text-brand">{p.role}</p>
              <p className="mt-2 text-[16px] leading-relaxed text-muted">{p.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const STEPS = [
  { title: "Book", text: "Call, email or use our online form. You can fill in your forms in advance and save about 10 minutes at the desk." },
  { title: "Bring", text: "A photo ID, your insurance card, a list of your medicines and allergies, and any recent X-rays." },
  { title: "Visit", text: "About 75 minutes: an exam, X-rays and a cleaning if your gums are healthy. Nothing is done without your agreement." },
];

export function FirstVisit() {
  return (
    <section id="first-visit" className="bg-white">
      <div className={`${wrap} grid gap-12 py-20 sm:py-24 lg:grid-cols-[1.15fr_0.85fr] lg:gap-20 lg:py-28`}>
        <div>
          <h2 className={h2}>Your first visit, step by step.</h2>
          <ol className="mt-10 space-y-8">
            {STEPS.map((s, i) => (
              <li key={s.title} className="grid grid-cols-[3rem_1fr] gap-4">
                <span className="font-display text-[44px] font-semibold leading-none text-brand/80 tabular-nums">{i + 1}</span>
                <div>
                  <h3 className="font-display text-[22px] font-semibold leading-tight">{s.title}</h3>
                  <p className="mt-1.5 max-w-[34rem] text-[16.5px] leading-relaxed text-muted">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="self-start rounded-3xl bg-brand-soft p-7 sm:p-9">
          <h3 className="font-display text-[24px] font-semibold leading-tight">Insurance</h3>
          <p className="mt-3 text-[16.5px] leading-relaxed text-ink/85">
            We are in network with Northwind Dental PPO, Evergreen Health Dental and Summit Mutual Dental. If your plan is
            not listed, we still file the claim for you.
          </p>
          <hr className="my-6 border-brand/20" />
          <h3 className="font-display text-[24px] font-semibold leading-tight">No insurance?</h3>
          <p className="mt-3 text-[16.5px] leading-relaxed text-ink/85">
            New patients pay a special $149 for the first visit. Or join the Brightside Club from $29 a month for two
            exams, two cleanings and 15% off other treatment.
          </p>
          <AskButton question="What is the Brightside Club?" className={`${btnPrimary} mt-6`}>
            Ask about the Club
          </AskButton>
        </div>
      </div>
    </section>
  );
}

const FAQ = [
  {
    q: "When should my child first see a dentist?",
    a: "By their first birthday, or when the first tooth appears. Children's visits are short and gentle, and parents may stay in the room.",
  },
  {
    q: "I am nervous about the dentist. What can you do?",
    a: "Tell us when you book and we will plan a slower, gentler visit. We can also offer nitrous oxide, or laughing gas, which wears off within minutes so you can drive yourself home.",
  },
  {
    q: "Are dental X-rays safe?",
    a: "We use low-dose digital X-rays, which give off far less radiation than old film X-rays. Most adults have bitewing X-rays once a year.",
  },
  {
    q: "What if I need to cancel?",
    a: "Please let us know at least 24 hours before your appointment. Later cancellations are charged a $50 fee.",
  },
];

export function Faq() {
  return (
    <section id="faq" className="bg-brand-mist">
      <div className={`${wrap} grid gap-10 py-20 sm:py-24 lg:grid-cols-[5fr_7fr] lg:gap-16`}>
        <div>
          <h2 className={h2}>Quick answers.</h2>
          <p className="mt-5 max-w-sm text-[17px] leading-relaxed text-muted">
            Something else on your mind? Ask the assistant. It answers from our own documents and shows you where.
          </p>
          <AskButton className={`${btnGhost} mt-7`}>Open the assistant</AskButton>
        </div>
        <div className="border-b border-line">
          {FAQ.map((f) => (
            <details key={f.q} className="group border-t border-line">
              <summary className="flex cursor-pointer items-center justify-between gap-6 py-5 font-display text-[20px] font-semibold leading-snug">
                {f.q}
                <span
                  aria-hidden
                  className="faq-plus grid size-8 shrink-0 place-items-center rounded-full bg-white text-brand transition-transform duration-300"
                >
                  <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </span>
              </summary>
              <p className="max-w-[40rem] pb-6 text-[16.5px] leading-relaxed text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Contact() {
  return (
    <section id="contact" className="bg-brand text-white" data-on-dark>
      <div className={`${wrap} py-20 sm:py-24`}>
        <h2 className="font-display text-[clamp(2.2rem,5.5vw,3.8rem)] font-semibold leading-[1.04] tracking-[-0.025em] text-balance">
          Ready when you are.
        </h2>
        <p className="mt-4 max-w-xl text-[18px] leading-relaxed text-[#d4efea]">
          Book a visit by phone or email. We reply to emails within one working day.
        </p>
        <div className="mt-9 flex flex-wrap items-center gap-x-8 gap-y-4">
          <a
            href={PHONE_HREF}
            className="inline-flex min-h-14 items-center rounded-full bg-sun px-8 font-display text-[22px] font-semibold text-ink transition-colors hover:bg-[#f7bd5d]"
          >
            {PHONE}
          </a>
          <a href={`mailto:${EMAIL}`} className="text-[18px] font-semibold underline underline-offset-4">
            {EMAIL}
          </a>
        </div>
      </div>
    </section>
  );
}

export async function DemoNotes() {
  const key = (await getDemoWidgetKey()) ?? "wk_your_key";
  const snippet = `<script src="${getEnv().SITE_URL}/widget.js" data-key="${key}" async></script>`;
  return (
    <section className="border-t border-line bg-[#f4f7f6]">
      <div className={`${wrap} grid gap-10 py-16 sm:py-20 lg:grid-cols-[5fr_7fr] lg:gap-16`}>
        <div className="min-w-0">
          <h2 className="font-display text-[clamp(1.6rem,3.2vw,2.2rem)] font-semibold leading-tight tracking-[-0.015em]">
            About this demo
          </h2>
          <p className="mt-4 max-w-md text-[16.5px] leading-relaxed text-muted">
            Brightside Dental does not exist. Its five documents are sample data, and the chat bubble in the corner
            answers only from them. Every answer shows the file and page it came from, and anything outside the
            documents gets an honest &quot;I do not know&quot;.
          </p>
          <Link href="/try" className={`${btnPrimary} mt-7`}>
            Try it with your own PDF
          </Link>
        </div>
        <div className="min-w-0">
          <p className="text-[15px] font-semibold">Installing it on a website takes one line:</p>
          <div className="mt-3 overflow-hidden rounded-2xl bg-[#0b1f1d]">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5">
              <span className="text-[13px] text-[#9fcdc6]">HTML</span>
              <CopyButton text={snippet} />
            </div>
            <pre className="overflow-x-auto px-4 py-4 font-mono text-[13.5px] leading-relaxed text-[#d9f2ee]">
              <code>{snippet}</code>
            </pre>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="bg-white">
      <div className={`${wrap} flex flex-wrap items-center gap-x-8 gap-y-3 py-8 text-[14px] text-muted`}>
        <span className="flex items-center gap-2 font-display text-[16px] font-semibold text-ink">
          <LogoMark className="size-6" /> Brightside Dental
        </span>
        <span>214 Linden Street, Suite 3, Fairview</span>
        <span className="sm:ml-auto">Demo site. All names, prices and policies are invented.</span>
      </div>
    </footer>
  );
}
