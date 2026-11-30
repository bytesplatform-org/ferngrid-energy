"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, Inbox } from "lucide-react";
import { fullName, INTEREST_SHORT } from "@/lib/admin/enquiries";
import { markAllEnquiriesRead, setEnquiryStatus, unreadCount, useAdmin } from "@/lib/admin/store";
import { relativeTime } from "@/lib/admin/utils";
import { Button } from "@/components/admin/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/admin/ui/popover";
import { Avatar } from "@/components/admin/shared/avatar";

/** Bell in the top bar: new (unread) website enquiries. */
export function NotificationsMenu() {
  const data = useAdmin();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const unread = unreadCount(data);
  const list = data.enquiries.filter((e) => e.status === "new");
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button className="relative flex size-10 items-center justify-center rounded-xl text-zinc-700 hover:bg-muted" aria-label={`Notifications${unread ? `, ${unread} new enquiries` : ""}`}>
          <Bell className="size-5" />
          {unread > 0 && (
            <span className="absolute right-1 top-1 flex min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold leading-4 text-white">
              {unread}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[380px] p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div>
            <div className="text-sm font-semibold">New enquiries</div>
            <div className="text-xs text-muted-foreground">{unread ? `${unread} unread from the contact form` : "Nothing new"}</div>
          </div>
          <Button variant="ghost" size="xs" onClick={() => markAllEnquiriesRead()} disabled={!unread}>
            <CheckCheck /> Mark all read
          </Button>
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
                  setEnquiryStatus(e.id, "read");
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
                    {e.business} · {e.interests.map((i) => INTEREST_SHORT[i]).join(", ")}
                  </span>
                  <span className="mt-1 block text-[11px] text-zinc-400">{relativeTime(e.receivedAt)}</span>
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
