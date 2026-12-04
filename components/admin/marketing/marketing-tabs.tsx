"use client";
import { useEffect, useState } from "react";
import { BarChart3, Send, Users } from "lucide-react";
import type { BulkEmailData } from "@/lib/admin/bulk-data";
import { Badge } from "@/components/admin/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/admin/ui/tabs";
import { PageHeader } from "@/components/admin/shared/page-header";
import { MarketingView } from "@/components/admin/sales/marketing-view";
import { AudienceView } from "./audience-view";
import { BulkEmailView } from "./bulk-email-view";

const TABS = ["overview", "bulk", "audience"] as const;
type Tab = (typeof TABS)[number];

/** Sales → Marketing: the campaign overview, bulk email with filters, and the audience (sign-ups, enquiries, CRM contacts). */
export function MarketingTabs({ data }: { data: BulkEmailData }) {
  const [tab, setTab] = useState<Tab>("overview");
  // Open the tab named in the address (#bulk, #audience) so links and reloads land in the right place.
  useEffect(() => {
    const fromHash = () => {
      const h = window.location.hash.slice(1) as Tab;
      if (TABS.includes(h)) setTab(h);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);
  const go = (t: Tab) => {
    setTab(t);
    history.replaceState(null, "", t === "overview" ? window.location.pathname : `#${t}`);
  };
  const sending = data.broadcasts.filter((b) => b.status === "sending" && b.queued > 0).length;
  const reachable = data.audience.filter((m) => !m.unsubscribed).length;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Marketing" description="Campaigns, bulk email to your audience, and everyone who signed up or got in touch" className="mb-0" />
      <Tabs value={tab} onValueChange={(v) => go(v as Tab)}>
        <TabsList>
          <TabsTrigger value="overview">
            <BarChart3 /> Overview
          </TabsTrigger>
          <TabsTrigger value="bulk">
            <Send /> Bulk email
            {sending > 0 && (
              <Badge variant="warning" className="ml-1">
                {sending} sending
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="audience">
            <Users /> Audience <span className="ml-0.5 tabular-nums opacity-70">{reachable}</span>
          </TabsTrigger>
        </TabsList>
        <TabsContent value="overview">
          <MarketingView embedded />
        </TabsContent>
        <TabsContent value="bulk">
          <BulkEmailView data={data} onOpenAudience={() => go("audience")} />
        </TabsContent>
        <TabsContent value="audience">
          <AudienceView data={data} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
