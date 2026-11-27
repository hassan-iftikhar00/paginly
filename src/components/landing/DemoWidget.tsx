import Script from "next/script";
import { getDemoWidgetKey } from "@/lib/demo";

// The real install: one script tag with the tenant's widget key.
export async function DemoWidget() {
  const key = await getDemoWidgetKey();
  if (!key) return null;
  return <Script src="/widget.js" data-key={key} strategy="afterInteractive" />;
}
