"use client";
import { PAGE_MEDIA } from "@/lib/admin/sections";
import { EditorPage, SectionPanel, SectionTabs, useEditor } from "@/components/admin/editor/editor";
import { FieldGrid, LinkLabelField, ObjectListField, SectionCard, StringListField, TextAreaField, TextField } from "@/components/admin/editor/fields";
import { MediaGrid } from "@/components/admin/editor/media";
import { PhraseCheck, SharedNote, where } from "./shared";

export function HomeEditor() {
  return (
    <EditorPage page="home" media={PAGE_MEDIA.home}>
      <SectionTabs>
        <SectionPanel id="hero">
          <SectionCard title="Hero" description={where("home", "hero")}>
            <FieldGrid>
              <TextField label="Headline" path={["home", "hero", "title"]} />
              <TextField label="Tagline" path={["home", "hero", "tagline"]} hint="Shown word by word as the hero scrolls." />
            </FieldGrid>
            <FieldGrid className="md:grid-cols-3">
              <LinkLabelField label="First button" path={["home", "hero", "buttons", "learn"]} />
              <LinkLabelField label="Second button" path={["home", "hero", "buttons", "explore"]} />
              <LinkLabelField label="Contact button" path={["home", "hero", "buttons", "contact"]} />
            </FieldGrid>
          </SectionCard>
        </SectionPanel>

        <SectionPanel id="software">
          <SectionCard title="Our Software" description={where("home", "software")}>
            <TextField label="Heading" path={["home", "ourSoftware", "title"]} />
            <TextAreaField
              label="Paragraph"
              path={["home", "ourSoftware", "body"]}
              rows={5}
              hint="Its first sentence is also the site's description in search results and link previews."
            />
            <TextField label="FEST full name" path={["fragments", "festName"]} hint="Spelled out in large type beside the paragraph." />
          </SectionCard>
        </SectionPanel>

        <SectionPanel id="glance">
          <SectionCard title="At a Glance" description={where("home", "glance")}>
            <TextField label="Label" path={["atAGlance", "label"]} className="md:max-w-sm" />
            <ObjectListField<{ label: string; value: string }>
              label="Facts"
              path={["atAGlance", "items"]}
              fixed
              hint="The layout shows four facts, in this order."
              itemTitle={(item) => item.label || "Fact"}
              renderItem={(p) => (
                <FieldGrid>
                  <TextField label="Label" path={[...p, "label"]} />
                  <TextField label="Value" path={[...p, "value"]} />
                </FieldGrid>
              )}
            />
          </SectionCard>
        </SectionPanel>

        <SectionPanel id="hourly">
          <SharedNote href="/admin/nerc?tab=difference" cta="Edit on the NERC page">
            The heading and paragraph of this story are shared with the NERC BAL-007-1 page.
          </SharedNote>
          <HourlyCta />
        </SectionPanel>

        <SectionPanel id="services">
          <SectionCard title="Our Services" description="Home · Our Services">
            <TextField label="Heading" path={["home", "ourServices", "title"]} className="md:max-w-md" />
            <TextAreaField label="Paragraph" path={["home", "ourServices", "body"]} rows={5} />
            <StringListField label="Steps" path={["fragments", "serviceSteps"]} itemLabel="Step" hint="Short steps lifted from the paragraph." />
          </SectionCard>
          <SectionCard title="Training Services" description="Home · Training Services">
            <TextField label="Heading" path={["home", "trainingServices", "title"]} className="md:max-w-md" />
            <TextAreaField label="Paragraph" path={["home", "trainingServices", "body"]} rows={6} />
            <StringListField label="Offerings" path={["fragments", "trainingOfferings"]} itemLabel="Offering" />
          </SectionCard>
        </SectionPanel>

        <SectionPanel id="media">
          <MediaGrid keys={PAGE_MEDIA.home} />
        </SectionPanel>
      </SectionTabs>
    </EditorPage>
  );
}

function HourlyCta() {
  const { draft } = useEditor();
  return (
    <SectionCard title="Call to action" description={where("home", "hourly")}>
      <TextField label="Statement" path={["fragments", "enoughEnergy"]} hint="Large line between the capacity and energy views." />
      <TextAreaField label="Paragraph" path={["hourlyCta", "body"]} rows={5} />
      <StringListField label="Highlighted phrases" path={["hourlyCta", "highlights"]} itemLabel="Phrase" hint="Phrases from the paragraph that light up in fern green. Copy them exactly." />
      <PhraseCheck text={draft.hourlyCta.body} phrases={draft.hourlyCta.highlights} />
      <LinkLabelField label="Button" path={["hourlyCta", "button"]} className="md:max-w-sm" />
    </SectionCard>
  );
}
