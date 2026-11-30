"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { ChevronUp, ExternalLink, LogOut, RotateCcw, Settings } from "lucide-react";
import { toast } from "sonner";
import { signOut } from "@/lib/admin/actions";
import { resetDemo, useAdmin } from "@/lib/admin/store";
import { cn } from "@/lib/admin/utils";
import { Button } from "@/components/admin/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/admin/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/admin/ui/dropdown-menu";
import { Avatar } from "@/components/admin/shared/avatar";
import { SITE_HREF } from "./nav";

export function ProfileMenu({ onNavigate, compact = false }: { onNavigate?: () => void; compact?: boolean }) {
  const data = useAdmin();
  const [confirm, setConfirm] = useState(false);
  const [signingOut, startSignOut] = useTransition();
  const name = "FernGrid Admin";
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            aria-label={compact ? "Account menu" : undefined}
            className={cn(
              "group flex w-full items-center gap-3 rounded-xl bg-sidebar-accent py-2 text-left transition-colors hover:bg-[#2b3320] data-[state=open]:bg-[#2b3320]",
              compact ? "justify-center px-0" : "px-2",
            )}
          >
            <Avatar name={name} color="bg-brand text-brand-foreground" size="lg" />
            {!compact && (
              <>
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block truncate text-[14px] font-medium text-white">{name}</span>
                  <span className="block truncate text-[12px] text-sidebar-muted">{data.content.site.email}</span>
                </span>
                <ChevronUp className="size-4 shrink-0 text-sidebar-muted transition-transform duration-200 group-data-[state=open]:rotate-180" />
              </>
            )}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start" sideOffset={8} className="w-[var(--radix-dropdown-menu-trigger-width)] min-w-56">
          <DropdownMenuItem asChild>
            <a href={SITE_HREF} target="_blank" rel="noreferrer">
              <ExternalLink /> View website
            </a>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/admin/settings" onClick={onNavigate}>
              <Settings /> Site settings
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setConfirm(true)}>
            <RotateCcw /> Reset demo data
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled={signingOut} onSelect={() => startSignOut(() => signOut())}>
            <LogOut /> {signingOut ? "Signing out…" : "Sign out"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset demo data?</DialogTitle>
            <DialogDescription>
              Every edit saved in this browser and every change to the enquiries inbox will be replaced with the original website copy and sample
              enquiries.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                resetDemo();
                setConfirm(false);
                toast.success("Demo data reset", { description: "The original website copy and sample enquiries are back." });
              }}
            >
              <RotateCcw /> Reset
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
