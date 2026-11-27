import { Suspense } from "react";
import { DemoWidget } from "@/components/landing/DemoWidget";
import {
  Contact,
  DemoBar,
  DemoNotes,
  Faq,
  FirstVisit,
  Footer,
  Hero,
  InfoBand,
  Services,
  SiteNav,
  Team,
} from "@/components/landing/sections";

export default function Home() {
  return (
    <>
      <DemoBar />
      <SiteNav />
      <main>
        <Hero />
        <InfoBand />
        <Services />
        <Team />
        <FirstVisit />
        <Faq />
        <Contact />
        <Suspense fallback={null}>
          <DemoNotes />
        </Suspense>
      </main>
      <Footer />
      <Suspense fallback={null}>
        <DemoWidget />
      </Suspense>
    </>
  );
}
