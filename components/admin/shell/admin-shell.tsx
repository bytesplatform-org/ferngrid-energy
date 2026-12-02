"use client";
import { useState } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { initSales, useHydrated } from "@/lib/admin/store";
import { cn } from "@/lib/admin/utils";
import { TooltipProvider } from "@/components/admin/ui/tooltip";
import { PageSkeleton } from "@/components/admin/shared/page-skeleton";
import { SalesPanels } from "@/components/admin/sales/panels";
import { Header } from "./header";
import { AdminSessionProvider, type AdminSession } from "./session-context";
import { Sidebar } from "./sidebar";

/** Frame for every /admin page: dark sidebar on the left, rounded white workspace on the right. */
export function AdminShell({ children, session }: { children: React.ReactNode; session: AdminSession }) {
  const hydrated = useHydrated();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  // The sales store starts from the records the layout loaded (browser only).
  initSales(session.email, session.sales);
  if (!hydrated) return <ShellFallback />;

  return (
    <AdminSessionProvider value={session}>
    <TooltipProvider>
      <div className="flex min-h-screen bg-frame">
        <div className="fixed inset-y-0 left-0 z-40 hidden lg:block">
          <Sidebar collapsed={collapsed} onToggleCollapse={() => setCollapsed((c) => !c)} />
        </div>
        <DialogPrimitive.Root open={mobileOpen} onOpenChange={setMobileOpen}>
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-zinc-950/50 lg:hidden" />
            <DialogPrimitive.Content className="fixed inset-y-0 left-0 z-50 lg:hidden" aria-describedby={undefined}>
              <DialogPrimitive.Title className="sr-only">Navigation</DialogPrimitive.Title>
              <Sidebar onNavigate={() => setMobileOpen(false)} />
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
        <div className={cn("flex min-w-0 flex-1 flex-col transition-[padding] duration-200 lg:h-screen lg:py-3 lg:pr-3", collapsed ? "lg:pl-[76px]" : "lg:pl-64")}>
          <div className="scrollbar-thin flex min-h-screen flex-1 flex-col bg-background lg:h-[calc(100vh-1.5rem)] lg:min-h-0 lg:overflow-y-auto lg:rounded-[24px]">
            <Header onMenu={() => setMobileOpen(true)} />
            <main className="flex-1 px-4 pb-6 pt-2 lg:px-8 lg:pb-8">
              <div className="mx-auto w-full max-w-[1480px]">{children}</div>
              <SalesPanels />
            </main>
          </div>
        </div>
      </div>
    </TooltipProvider>
    </AdminSessionProvider>
  );
}

export function ShellFallback() {
  return (
    <div className="flex min-h-screen bg-frame lg:p-3">
      <div className="hidden w-64 shrink-0 lg:block" />
      <div className="flex-1 bg-background p-8 lg:rounded-[24px]">
        <PageSkeleton />
      </div>
    </div>
  );
}
