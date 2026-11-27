import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ChatPanel } from "@/components/chat/ChatPanel";
import { getTenantByKey, publicConfig } from "@/lib/tenants";

export const metadata: Metadata = {
  title: "Chat",
  robots: { index: false, follow: false },
};

export default function EmbedPage({ params }: PageProps<"/embed/[key]">) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Loader params={params} />
    </Suspense>
  );
}

// params and the database read are request-time data, so they live inside Suspense.
async function Loader({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const tenant = await getTenantByKey(key);
  if (!tenant) notFound();
  return <ChatPanel widgetKey={key} config={publicConfig(tenant)} variant="widget" />;
}

function Skeleton() {
  return (
    <div className="flex h-dvh flex-col bg-white">
      <div className="h-[68px] bg-brand" />
      <div className="flex-1 space-y-3 p-4">
        <div className="h-12 w-3/4 rounded-2xl bg-brand-soft" />
      </div>
    </div>
  );
}
