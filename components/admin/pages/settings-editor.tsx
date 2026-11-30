"use client";
import { useState } from "react";
import { Eye, EyeOff, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { PAGE_MEDIA } from "@/lib/admin/sections";
import { EditorPage, SectionPanel, SectionTabs, useEditor } from "@/components/admin/editor/editor";
import { FieldGrid, LinkLabelField, ObjectListField, SectionCard, StringListField, TextAreaField, TextField } from "@/components/admin/editor/fields";
import { MediaGrid } from "@/components/admin/editor/media";
import { Button } from "@/components/admin/ui/button";
import { Input } from "@/components/admin/ui/input";
import { Label } from "@/components/admin/ui/label";
import { where } from "./shared";

export function SettingsEditor() {
  return (
    <EditorPage page="settings" media={[...PAGE_MEDIA.footer, ...PAGE_MEDIA.brand]}>
      <SectionTabs>
        <SectionPanel id="business">
          <BusinessDetails />
        </SectionPanel>

        <SectionPanel id="navigation">
          <SectionCard title="Navigation" description={where("settings", "navigation")}>
            <ObjectListField<{ label: string; href: string }>
              path={["nav"]}
              fixed
              hint="Menu labels, in the order they appear. Each item links to its page."
              itemTitle={(item) => item.label || "Menu item"}
              renderItem={(p) => <LinkLabelField label="Label" path={p} className="md:max-w-md" />}
            />
          </SectionCard>
        </SectionPanel>

        <SectionPanel id="footer">
          <SectionCard title="Closing section" description={where("settings", "footer")}>
            <StringListField label="Statement lines" path={["home", "closing", "lines"]} itemLabel="Line" fixed hint="Three lines, set in large type." />
            <TextAreaField label="Consultation paragraph" path={["home", "closing", "body"]} rows={3} />
            <FieldGrid>
              <LinkLabelField label="Explore button" path={["home", "closing", "buttons", "explore"]} />
              <LinkLabelField label="Contact button" path={["home", "closing", "buttons", "contact"]} />
            </FieldGrid>
            <TextField label="Copyright line" path={["home", "footer", "copyright"]} />
          </SectionCard>
          <MediaGrid keys={PAGE_MEDIA.footer} />
        </SectionPanel>

        <SectionPanel id="brand">
          <MediaGrid keys={PAGE_MEDIA.brand} />
        </SectionPanel>

        <SectionPanel id="account">
          <AdminAccount />
        </SectionPanel>
      </SectionTabs>
    </EditorPage>
  );
}

function BusinessDetails() {
  const { get } = useEditor();
  return (
    <SectionCard title="Business details" description={where("settings", "business")}>
      <FieldGrid>
        <TextField label="Company name" path={["site", "name"]} hint="Used in browser tab titles and link previews." />
        <TextField label="Short name" path={["site", "shortName"]} />
        <TextField label="Email" type="email" path={["site", "email"]} hint="Shown in the menu, the footer and the contact page." />
        <TextField label="Phone" type="tel" path={["site", "phone"]} />
        <TextField label="Phone link" path={["site", "phoneHref"]} hint="What phones dial, e.g. tel:+15182270290." />
        <div className="space-y-1.5">
          <Label className="text-[13px]">Website address</Label>
          <Input value={String(get(["site", "url"]))} readOnly disabled className="h-10" />
          <p className="text-[12px] text-muted-foreground">Set when the site is deployed.</p>
        </div>
      </FieldGrid>
    </SectionCard>
  );
}

/** Demo only: credentials come from environment variables until Supabase Auth is connected. */
function AdminAccount() {
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({ username: "", current: "", next: "", confirm: "" });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const mismatch = form.next && form.confirm && form.next !== form.confirm;
  return (
    <SectionCard title="Admin account" description="The username and password for this admin panel.">
      <div className="grid max-w-xl gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="acct-user" className="text-[13px]">New username</Label>
          <Input id="acct-user" value={form.username} onChange={set("username")} autoComplete="username" className="h-10 bg-zinc-50/60" placeholder="Leave blank to keep the current one" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="acct-current" className="text-[13px]">Current password</Label>
          <Input id="acct-current" type={show ? "text" : "password"} value={form.current} onChange={set("current")} autoComplete="current-password" className="h-10 bg-zinc-50/60" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="acct-next" className="text-[13px]">New password</Label>
            <Input id="acct-next" type={show ? "text" : "password"} value={form.next} onChange={set("next")} autoComplete="new-password" className="h-10 bg-zinc-50/60" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="acct-confirm" className="text-[13px]">Confirm new password</Label>
            <Input id="acct-confirm" type={show ? "text" : "password"} value={form.confirm} onChange={set("confirm")} autoComplete="new-password" className="h-10 bg-zinc-50/60" aria-invalid={!!mismatch} />
            {mismatch && <p className="text-[12px] text-red-600">The passwords don&apos;t match.</p>}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            disabled={!form.current || (!form.username && !form.next) || !!mismatch}
            onClick={() => {
              setForm({ username: "", current: "", next: "", confirm: "" });
              toast("Not changed in the demo", {
                description: "Sign-in details are set on the server for now. This form goes live with the database connection.",
              });
            }}
          >
            <KeyRound /> Update sign-in details
          </Button>
          <Button variant="ghost" onClick={() => setShow((s) => !s)}>
            {show ? <EyeOff /> : <Eye />} {show ? "Hide" : "Show"} passwords
          </Button>
        </div>
      </div>
    </SectionCard>
  );
}
