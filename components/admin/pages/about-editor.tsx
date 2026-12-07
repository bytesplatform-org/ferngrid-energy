"use client";
import { Fragment } from "react";
import { splitPhrases } from "@/lib/text";
import { PAGE_MEDIA } from "@/lib/admin/sections";
import { EditorPage, SectionPanel, SectionTabs, useEditor } from "@/components/admin/editor/editor";
import { FieldGrid, SectionCard, StringListField, TextAreaField, TextField } from "@/components/admin/editor/fields";
import { MediaGrid } from "@/components/admin/editor/media";
import { PhraseCheck, where } from "./shared";

export function AboutEditor() {
  return (
    <EditorPage page="about" media={PAGE_MEDIA.about}>
      <SectionTabs>
        <SectionPanel id="hero">
          <Hero />
        </SectionPanel>

        <SectionPanel id="expertise">
          <SectionCard title="Built on Power Systems Expertise" description="About · the heading stays on screen while three steps play beside it">
            <TextField label="Heading" path={["about", "expertise", "heading"]} className="md:max-w-xl" />
          </SectionCard>
          <SectionCard title="Step 1 · Founded" description="The founding year, a ruler of the decade, and the first paragraph">
            <TextAreaField label="Paragraph" path={["about", "expertise", "paragraphs", 0]} rows={4} />
            <TextField label="Experience line" path={["aboutFragments", "decade"]} hint="Under the ruler. The year and its label are edited in the Hero tab." />
          </SectionCard>
          <SectionCard title="Step 2 · Sectors" description="Three sectors wired to the FernGrid logo, and the second paragraph">
            <TextAreaField label="Paragraph" path={["about", "expertise", "paragraphs", 1]} rows={6} />
            <StringListField
              label="Sectors"
              path={["aboutFragments", "sectors"]}
              itemLabel="Sector"
              fixed
              hint="Top, bottom left, then bottom right of the diagram."
            />
          </SectionCard>
          <SectionCard title="Step 3 · What we combine" description="Three overlapping circles around the logo, and the third paragraph">
            <TextAreaField label="Paragraph" path={["about", "expertise", "paragraphs", 2]} rows={4} />
            <StringListField
              label="Circles"
              path={["aboutFragments", "combine"]}
              itemLabel="Circle"
              fixed
              hint="Top, bottom left, then bottom right."
            />
          </SectionCard>
        </SectionPanel>

        <SectionPanel id="trust">
          <Trust />
        </SectionPanel>

        <SectionPanel id="media">
          <MediaGrid keys={PAGE_MEDIA.about} />
        </SectionPanel>
      </SectionTabs>
    </EditorPage>
  );
}

function Hero() {
  const { draft } = useEditor();
  const { statement, highlights } = draft.about.hero;
  return (
    <>
      <SectionCard title="Title" description={where("about", "hero")}>
        <TextField label="Title" path={["about", "title"]} className="md:max-w-md" hint="The giant word the camera flies through." />
        <TextField label="Main heading (H1)" path={["about", "heading"]} hint="Read by search engines and screen readers; not shown on screen." />
        <TextAreaField label="Founding sentence" path={["about", "hero", "statement"]} rows={3} hint="Revealed behind the title as you scroll." />
        <StringListField
          label="Highlighted words"
          path={["about", "hero", "highlights"]}
          itemLabel="Phrase"
          addLabel="Add phrase"
          hint="Set in fern green. Copy them exactly as they appear in the sentence."
        />
        <PhraseCheck text={statement} phrases={highlights} />
      </SectionCard>
      <SectionCard title="Bottom bar" description="About · the line along the bottom of the hero">
        <FieldGrid className="md:grid-cols-3">
          <TextField label="Left label" path={["about", "hero", "label"]} />
          <TextField label="“Founded in” label" path={["aboutFragments", "founded"]} hint="Also above the year in Expertise step 1." />
          <TextField label="Year" path={["aboutFragments", "year"]} hint="Also the big year in Expertise step 1 (its last digit in fern)." />
        </FieldGrid>
      </SectionCard>
    </>
  );
}

function Trust() {
  const { draft } = useEditor();
  const { heading, highlights, body, underlines } = draft.about.trust;
  return (
    <>
      <SectionCard title="Heading" description="About · fills the screen over the tower photo, then sits above the paragraph">
        <TextField label="Heading" path={["about", "trust", "heading"]} className="md:max-w-xl" />
        <StringListField
          label="Highlighted words"
          path={["about", "trust", "highlights"]}
          itemLabel="Phrase"
          addLabel="Add phrase"
          hint="Set in fern green. Copy them exactly as they appear in the heading."
        />
        <PhraseCheck text={heading} phrases={highlights} />
      </SectionCard>
      <SectionCard title="Verbs" description="About · the three underlined words between the heading and the paragraph">
        <StringListField label="Verbs" path={["aboutFragments", "verbs"]} itemLabel="Verb" fixed />
      </SectionCard>
      <SectionCard title="Paragraph" description="About · under the heading">
        <TextAreaField label="Paragraph" path={["about", "trust", "body"]} rows={6} />
        <StringListField
          label="Underlined phrases"
          path={["about", "trust", "underlines"]}
          itemLabel="Phrase"
          addLabel="Add phrase"
          hint="Phrases from the paragraph that get a fern underline. Copy them exactly."
        />
        <PhraseCheck text={body} phrases={underlines} effect="underlined" />
        <div className="rounded-xl bg-zinc-50 px-4 py-3 text-[13px] leading-relaxed text-muted-foreground">
          <span className="mb-1 block text-[11px] font-medium uppercase tracking-wide">Preview</span>
          {splitPhrases(body, underlines).map((run, i) =>
            run.hit ? (
              <span key={i} className="font-medium text-foreground underline decoration-brand decoration-2 underline-offset-4">
                {run.text}
              </span>
            ) : (
              <Fragment key={i}>{run.text}</Fragment>
            ),
          )}
        </div>
      </SectionCard>
    </>
  );
}
