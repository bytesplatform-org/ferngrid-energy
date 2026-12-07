"use client";
import { Fragment } from "react";
import { splitPhrases } from "@/lib/text";
import { PAGE_MEDIA } from "@/lib/admin/sections";
import { EditorPage, SectionPanel, SectionTabs, useEditor } from "@/components/admin/editor/editor";
import { ButtonField, FieldGrid, SectionCard, StringListField, TextAreaField, TextField } from "@/components/admin/editor/fields";
import { MediaGrid } from "@/components/admin/editor/media";
import { PhraseCheck, where } from "./shared";

export function NercEditor() {
  return (
    <EditorPage page="nerc" media={PAGE_MEDIA.nerc}>
      <SectionTabs>
        <SectionPanel id="hero">
          <Hero />
        </SectionPanel>
        <SectionPanel id="difference">
          <Difference />
        </SectionPanel>
        <SectionPanel id="requirements">
          <Requirements />
        </SectionPanel>
        <SectionPanel id="scenarios">
          <Scenarios />
        </SectionPanel>
        <SectionPanel id="festEra">
          <FestEra />
        </SectionPanel>
        <SectionPanel id="media">
          <MediaGrid keys={PAGE_MEDIA.nerc} />
        </SectionPanel>
      </SectionTabs>
    </EditorPage>
  );
}

function Hero() {
  const { draft } = useEditor();
  const { requireLine, requireUnderlines } = draft.nercFragments;
  return (
    <>
      <SectionCard title="Title" description={where("nerc", "hero")}>
        <TextField label="Title" path={["nerc", "title"]} className="md:max-w-md" hint="Also the page title in browser tabs." />
        <TextField label="Main heading (H1)" path={["nerc", "heading"]} hint="Read by search engines and screen readers; not shown on screen." />
        <TextAreaField label="Requirement line" path={["nercFragments", "requireLine"]} rows={3} hint="Revealed after the title as you scroll." />
        <StringListField
          label="Underlined phrases"
          path={["nercFragments", "requireUnderlines"]}
          itemLabel="Phrase"
          addLabel="Add phrase"
          hint="Phrases from the line set in fern with an underline. Copy them exactly."
        />
        <PhraseCheck text={requireLine} phrases={requireUnderlines} effect="underlined" />
        <div className="rounded-xl bg-zinc-50 px-4 py-3 text-[13px] leading-relaxed text-muted-foreground">
          <span className="mb-1 block text-[11px] font-medium uppercase tracking-wide">Preview</span>
          {splitPhrases(requireLine, requireUnderlines).map((run, i) =>
            run.hit ? (
              <span key={i} className="font-medium text-brand-strong underline decoration-brand decoration-2 underline-offset-4">
                {run.text}
              </span>
            ) : (
              <Fragment key={i}>{run.text}</Fragment>
            ),
          )}
        </div>
      </SectionCard>
      <SectionCard title="Bottom bar" description="NERC BAL-007-1 · the line along the bottom of the hero">
        <FieldGrid>
          <TextField label="Left label" path={["nerc", "heroLabel"]} />
          <TextField label="Right label" path={["nercFragments", "asOf"]} hint="Set in fern." />
        </FieldGrid>
      </SectionCard>
    </>
  );
}

function Difference() {
  const { draft } = useEditor();
  const era = draft.nerc.eraDifference;
  return (
    <>
      <SectionCard title="Question" description="NERC BAL-007-1 · also the question in the Home page's Software section">
        <TextField label="Heading" path={["nerc", "eraDifference", "heading"]} />
        <StringListField
          label="Highlighted words in the heading"
          path={["nerc", "eraDifference", "highlights"]}
          itemLabel="Phrase"
          addLabel="Add phrase"
          hint="Set in fern green. Copy them exactly as they appear in the heading."
        />
        <PhraseCheck text={era.heading} phrases={era.highlights} />
        <TextField label="Statement" path={["fragments", "enoughEnergy"]} hint="The large line under the heading (also on the Home page)." />
        <TextAreaField label="Paragraph" path={["nerc", "eraDifference", "body"]} rows={6} />
      </SectionCard>
      <SectionCard title="Chart labels" description="NERC BAL-007-1 · the single capacity bar splitting into hourly bars">
        <FieldGrid>
          <TextField label="Capacity bar label, line 1" path={["nerc", "eraDifference", "chart", "capacity", 0]} />
          <TextField label="Capacity bar label, line 2" path={["nerc", "eraDifference", "chart", "capacity", 1]} />
          <TextField label="Fuel line label" path={["nerc", "eraDifference", "chart", "fuelStorage"]} />
          <TextField label="Hourly bars label" path={["nerc", "eraDifference", "chart", "demand"]} />
        </FieldGrid>
        <TextField label="Timeline label" path={["nerc", "eraDifference", "chart", "timeline"]} />
      </SectionCard>
    </>
  );
}

function Requirements() {
  const { draft } = useEditor();
  const steps = draft.nerc.requirements.steps;
  return (
    <>
      <SectionCard title="New BAL-007-1 Requirements" description={where("nerc", "requirements")}>
        <TextField label="Heading" path={["nerc", "requirements", "heading"]} className="md:max-w-xl" hint="The same heading sits above the Scenarios paragraph, so editing it here changes both." />
        <TextAreaField label="Introduction" path={["nerc", "requirements", "intro"]} rows={3} hint="Shown before the four requirements; it ends with “…that account for”." />
      </SectionCard>
      {steps.map((step, i) => (
        <SectionCard
          key={i}
          title={`Requirement ${i + 1} · ${step.title || "Untitled"}`}
          description="A large title, its description, and labels on the drawing beside it"
        >
          <TextField label="Title" path={["nerc", "requirements", "steps", i, "title"]} className="md:max-w-md" hint="Also its tab along the bottom of the screen." />
          <TextAreaField label="Description" path={["nerc", "requirements", "accountFor", i]} rows={2} />
          <StringListField
            label="Drawing labels"
            path={["nerc", "requirements", "steps", i, "callouts"]}
            itemLabel="Label"
            multiline
            pinned
            hint="Each label points at a fixed spot on the drawing. Press Enter in a label to break it onto two lines."
          />
        </SectionCard>
      ))}
      <SectionCard title="Closing statement" description="NERC BAL-007-1 · the large line after the four requirements">
        <TextField label="Statement" path={["fragments", "eeaForecast"]} />
      </SectionCard>
    </>
  );
}

function Scenarios() {
  const { draft } = useEditor();
  const req = draft.nerc.requirements;
  return (
    <>
      <SectionCard title="Heading" description="NERC BAL-007-1 · above the paragraph beside the scenario diagram">
        <TextField
          label="Heading"
          path={["nerc", "requirements", "heading"]}
          className="md:max-w-xl"
          hint="The same heading opens the Requirements section, so editing it here changes both."
        />
        <StringListField
          label="Highlighted words in the heading"
          path={["nerc", "requirements", "highlights"]}
          itemLabel="Phrase"
          addLabel="Add phrase"
          hint="Set in fern green in this section. Copy them exactly as they appear in the heading."
        />
        <PhraseCheck text={req.heading} phrases={req.highlights} />
      </SectionCard>
      <SectionCard title="Paragraph" description="NERC BAL-007-1 · beside the scenario diagram">
        <TextAreaField label="Paragraph" path={["nerc", "requirements", "scenariosIntro"]} rows={5} />
        <StringListField
          label="Highlighted phrases"
          path={["nerc", "requirements", "scenariosHighlights"]}
          itemLabel="Phrase"
          addLabel="Add phrase"
          hint="Phrases from the paragraph that get a fern highlight. Copy them exactly."
        />
        <PhraseCheck text={req.scenariosIntro} phrases={req.scenariosHighlights} />
      </SectionCard>
      <SectionCard title="Scenario diagram" description="NERC BAL-007-1 · the Base Scenario with four scenarios around it">
        <FieldGrid className="md:grid-cols-3">
          <TextField label="Base scenario" path={["nercFragments", "baseScenario"]} />
          <TextField label="Base scenario note" path={["nercFragments", "expected"]} />
          <TextField label="Label over the four boxes" path={["nercFragments", "contingencies"]} />
        </FieldGrid>
        <StringListField
          label="Scenarios"
          path={["nerc", "requirements", "stressScenarios"]}
          itemLabel="Scenario"
          fixed
          hint="Four boxes around the Base Scenario (also on the FEST page)."
        />
      </SectionCard>
    </>
  );
}

function FestEra() {
  const { draft } = useEditor();
  const fe = draft.nerc.festAndEra;
  return (
    <>
      <SectionCard title="FernGrid Energy and ERAs" description={where("nerc", "festEra")}>
        <TextField label="Heading" path={["nerc", "festAndEra", "heading"]} />
        <StringListField
          label="Highlighted words in the heading"
          path={["nerc", "festAndEra", "highlights"]}
          itemLabel="Phrase"
          addLabel="Add phrase"
          hint="Set in fern green. Copy them exactly as they appear in the heading."
        />
        <PhraseCheck text={fe.heading} phrases={fe.highlights} />
        <TextAreaField
          label="Paragraph"
          path={["nerc", "festAndEra", "body"]}
          rows={6}
          hint="Lights up sentence by sentence. Its first sentence is also the FEST page's search description."
        />
        <ButtonField title="Button" path={["nerc", "festAndEra", "button"]} className="lg:max-w-xl" />
      </SectionCard>
      <SectionCard title="Diagram" description="NERC BAL-007-1 · FEST at the centre, the factors around it, then the hourly dispatch bars">
        <TextField label="Centre label" path={["nerc", "festAndEra", "coreLabel"]} className="md:max-w-xs" hint="Under the logo in the circle." />
        <StringListField
          label="Factors around the circle"
          path={["nercFragments", "festFactors"]}
          itemLabel="Factor"
          fixed
          hint="Five chips placed evenly around the circle (also on the FEST page)."
        />
        <FieldGrid>
          <TextField label="Label above the bars" path={["nercFragments", "dispatches"]} />
          <TextField label="Line under the bars" path={["nercFragments", "emergencies"]} />
        </FieldGrid>
      </SectionCard>
    </>
  );
}
