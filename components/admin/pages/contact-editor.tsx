"use client";
import { PAGE_MEDIA } from "@/lib/admin/sections";
import { EditorPage, SectionPanel, SectionTabs } from "@/components/admin/editor/editor";
import { FieldGrid, SectionCard, StringListField, TextAreaField, TextField } from "@/components/admin/editor/fields";
import { MediaGrid } from "@/components/admin/editor/media";
import { SharedNote, where } from "./shared";

const FIELDS = [
  ["firstName", "First name field"],
  ["lastName", "Last name field"],
  ["email", "Email field"],
  ["phone", "Phone field"],
  ["business", "Business field"],
  ["message", "Message field"],
] as const;

export function ContactEditor() {
  return (
    <EditorPage page="contact" media={PAGE_MEDIA.contact}>
      <SectionTabs>
        <SectionPanel id="intro">
          <SectionCard title="Intro" description={where("contact", "intro")}>
            <TextField label="Page title" path={["contact", "title"]} className="md:max-w-sm" />
            <TextField label="Main heading (H1)" path={["contact", "heading"]} hint="Read by search engines and screen readers; not shown on screen." />
            <TextAreaField label="Introduction" path={["contact", "intro"]} rows={3} hint="Also the page's search description." />
            <TextField label="Closing line" path={["contact", "outro"]} />
          </SectionCard>
          <SharedNote href="/admin/settings?tab=business" cta="Edit business details">
            The email address and phone number shown here come from Site Settings.
          </SharedNote>
        </SectionPanel>

        <SectionPanel id="form">
          <SectionCard title="Contact form" description={where("contact", "form")}>
            <FieldGrid>
              <TextField label="Form heading" path={["contact", "form", "heading"]} />
              <TextField label="Submit button" path={["contact", "form", "submit"]} />
            </FieldGrid>
            <FieldGrid className="md:grid-cols-3">
              {FIELDS.map(([key, label]) => (
                <TextField key={key} label={label} path={["contact", "form", "fields", key]} />
              ))}
            </FieldGrid>
            <TextField label="Interests question" path={["contact", "form", "interestsLabel"]} className="md:max-w-md" />
            <StringListField label="Interest options" path={["contact", "form", "interests"]} itemLabel="Option" hint="The checkboxes visitors pick from. Enquiries are grouped by these." />
          </SectionCard>
        </SectionPanel>

        <SectionPanel id="media">
          <MediaGrid keys={PAGE_MEDIA.contact} />
        </SectionPanel>
      </SectionTabs>
    </EditorPage>
  );
}
