"use client";
import { PAGE_MEDIA } from "@/lib/admin/sections";
import { EditorPage, SectionPanel, SectionTabs } from "@/components/admin/editor/editor";
import { FieldGrid, SectionCard, StringListField, TextAreaField, TextField } from "@/components/admin/editor/fields";
import { MediaGrid } from "@/components/admin/editor/media";
import { where } from "./shared";

export function AboutEditor() {
  return (
    <EditorPage page="about" media={PAGE_MEDIA.about}>
      <SectionTabs>
        <SectionPanel id="expertise">
          <SectionCard title="Built on Power Systems Expertise" description={where("about", "expertise")}>
            <FieldGrid>
              <TextField label="Page title" path={["about", "title"]} />
              <TextField label="Section heading" path={["about", "expertise", "heading"]} />
            </FieldGrid>
            <StringListField
              label="Paragraphs"
              path={["about", "expertise", "paragraphs"]}
              itemLabel="Paragraph"
              multiline
              fixed
              hint="Three paragraphs, one per step of the story. The first sentence of the first paragraph is the page's search description."
            />
          </SectionCard>
        </SectionPanel>

        <SectionPanel id="trust">
          <SectionCard title="Engineering You Can Trust" description={where("about", "trust")}>
            <TextField label="Heading" path={["about", "trust", "heading"]} className="md:max-w-md" />
            <TextAreaField label="Text before the underlined phrase" path={["about", "trust", "before"]} rows={4} />
            <TextField label="Underlined phrase" path={["about", "trust", "emphasis"]} />
            <TextAreaField label="Text after the underlined phrase" path={["about", "trust", "after"]} rows={3} />
          </SectionCard>
        </SectionPanel>

        <SectionPanel id="highlights">
          <SectionCard title="Highlights" description={where("about", "highlights")}>
            <FieldGrid className="md:grid-cols-3">
              <TextField label="“Founded in” label" path={["aboutFragments", "founded"]} />
              <TextField label="Year" path={["aboutFragments", "year"]} />
              <TextField label="Experience line" path={["aboutFragments", "decade"]} />
            </FieldGrid>
            <FieldGrid>
              <StringListField label="Sectors" path={["aboutFragments", "sectors"]} itemLabel="Sector" fixed />
              <StringListField label="Evolution steps" path={["aboutFragments", "evolution"]} itemLabel="Step" fixed />
              <StringListField label="What we combine" path={["aboutFragments", "combine"]} itemLabel="Strand" fixed />
              <StringListField label="Verbs" path={["aboutFragments", "verbs"]} itemLabel="Verb" fixed hint="“Written. Developed. Tested.”" />
            </FieldGrid>
          </SectionCard>
        </SectionPanel>

        <SectionPanel id="media">
          <MediaGrid keys={PAGE_MEDIA.about} />
        </SectionPanel>
      </SectionTabs>
    </EditorPage>
  );
}
