"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, Inbox } from "lucide-react";
import { fullName, interestShort } from "@/lib/enquiries/types";
import { relativeTime } from "@/lib/admin/utils";
import { Button } from "@/components/admin/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/admin/ui/popover";
import { Avatar } from "@/components/admin/shared/avatar";
import { useAdminSession } from "./session-context";

/** Bell in the top bar: website enquiries still marked "new". */
export function NotificationsMenu() {
  const session = useAdminSession();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const count = session?.newCount ?? 0;
  const list = (session?.recent ?? []).filter((e) => e.status === "new");
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button className="relative flex size-10 items-center justify-center rounded-xl text-zinc-700 hover:bg-muted" aria-label={`Notifications${count ? `, ${count} new enquiries` : ""}`}>
          <Bell className="size-5" />
          {count > 0 && (
            <span className="absolute right-1 top-1 flex min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold leading-4 text-white">
              {count}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[380px] p-0">
        <div className="border-b border-border px-4 py-3">
          <div className="text-sm font-semibold">New enquiries</div>
          <div className="text-xs text-muted-foreground">{count ? `${count} from the contact form, not yet contacted` : "Nothing new"}</div>
        </div>
        <ul className="scrollbar-thin max-h-[420px] overflow-y-auto">
          {list.length === 0 && (
            <li className="flex flex-col items-center gap-2 px-4 py-10 text-center text-sm text-muted-foreground">
              <Inbox className="size-5" />
              You&apos;re all caught up.
            </li>
          )}
          {list.map((e) => (
            <li key={e.id} className="border-b border-border last:border-0">
              <button
                className="flex w-full gap-3 bg-primary-soft/40 px-4 py-3 text-left hover:bg-muted/60"
                onClick={() => {
                  setOpen(false);
                  router.push(`/admin/enquiries?enquiry=${e.id}`);
                }}
              >
                <Avatar name={fullName(e)} size="md" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-[13px] font-semibold">{fullName(e)}</span>
                    <span className="size-1.5 shrink-0 rounded-full bg-brand" />
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {[e.company, e.interests.map(interestShort).join(", ")].filter(Boolean).join(" · ")}
                  </span>
                  <span className="mt-1 block text-[11px] text-zinc-400">{relativeTime(e.createdAt)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="border-t border-border p-2">
          <Button
            variant="ghost"
            size="sm"
            className="w-full"
            onClick={() => {
              setOpen(false);
              router.push("/admin/enquiries");
            }}
          >
            Open the inbox
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
