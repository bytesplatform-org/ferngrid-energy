"use client";
import { PAGE_MEDIA } from "@/lib/admin/sections";
import { EditorPage, SectionPanel, SectionTabs, useEditor } from "@/components/admin/editor/editor";
import { ButtonField, FieldGrid, ObjectListField, SectionCard, StringListField, TextAreaField, TextField } from "@/components/admin/editor/fields";
import { MediaGrid } from "@/components/admin/editor/media";
import { PhraseCheck, where } from "./shared";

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
            <TextField label="Main heading (H1)" path={["home", "hero", "heading"]} hint="Read by search engines and screen readers; not shown on screen." />
          </SectionCard>
          <SectionCard title="Buttons" description="Along the bottom of the hero">
            <div className="grid gap-4 lg:grid-cols-3">
              <ButtonField title="First button" path={["home", "hero", "buttons", "learn"]} />
              <ButtonField title="Second button" path={["home", "hero", "buttons", "explore"]} />
              <ButtonField title="Contact button" path={["home", "hero", "buttons", "contact"]} />
            </div>
          </SectionCard>
        </SectionPanel>

        <SectionPanel id="intro">
          <SectionCard title="Intro" description={where("home", "intro")}>
            <StringListField
              label="Stacked words"
              path={["home", "triad"]}
              itemLabel="Word"
              pinned
              hint="Each word belongs to its own scene, so the order is fixed: 1 stays lit before Our Software, 2 is the word the camera dives through into Our Services (works best with an “I” in it), 3 leads into Training. You can rename them."
            />
          </SectionCard>
        </SectionPanel>

        <SectionPanel id="software">
          <OurSoftware />
          <SectionCard title="At a Glance" description="Home · the four facts after Our Software">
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
          <EnergyStory />
        </SectionPanel>

        <SectionPanel id="services">
          <SectionCard title="Our Services" description={where("home", "services")}>
            <TextField label="Heading" path={["home", "ourServices", "title"]} className="md:max-w-md" />
            <TextAreaField label="Paragraph" path={["home", "ourServices", "body"]} rows={5} />
            <StringListField label="Steps" path={["fragments", "serviceSteps"]} itemLabel="Step" hint="Short steps lifted from the paragraph." />
          </SectionCard>
        </SectionPanel>

        <SectionPanel id="training">
          <SectionCard title="Training Services" description={where("home", "training")}>
            <FieldGrid>
              <TextField label="Heading" path={["home", "trainingServices", "title"]} />
              <TextField label="Big background word" path={["home", "trainingServices", "bigWord"]} hint="Set in giant type along the bottom of the panel." />
            </FieldGrid>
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

function OurSoftware() {
  const { draft } = useEditor();
  const { body, highlights } = draft.home.ourSoftware;
  return (
    <SectionCard title="Our Software" description="Home · the photo panel after the intro">
      <FieldGrid>
        <TextField label="Heading" path={["home", "ourSoftware", "title"]} />
        <TextField label="Big background word" path={["home", "ourSoftware", "bigWord"]} hint="Set in giant type along the bottom of the panel." />
      </FieldGrid>
      <TextAreaField
        label="Paragraph"
        path={["home", "ourSoftware", "body"]}
        rows={5}
        hint="Its first sentence is also the site's description in search results and link previews."
      />
      <StringListField
        label="Highlighted phrases"
        path={["home", "ourSoftware", "highlights"]}
        itemLabel="Phrase"
        addLabel="Add phrase"
        hint="Phrases from the paragraph that light up in fern green. Copy them exactly."
      />
      <PhraseCheck text={body} phrases={highlights} />
      <ButtonField title="Button" path={["home", "ourSoftware", "button"]} className="lg:max-w-xl" />
    </SectionCard>
  );
}

/** The capacity vs. energy story, in the order it plays on the page. */
function EnergyStory() {
  const { draft } = useEditor();
  const era = draft.nerc.eraDifference;
  const cta = draft.hourlyCta;
  return (
    <>
      <SectionCard title="Question" description="Home · the question after At a Glance. Also shown on the NERC BAL-007-1 page.">
        <TextField label="Heading" path={["nerc", "eraDifference", "heading"]} />
        <StringListField
          label="Highlighted words in the heading"
          path={["nerc", "eraDifference", "highlights"]}
          itemLabel="Phrase"
          addLabel="Add phrase"
          hint="Set in fern green. Copy them exactly as they appear in the heading."
        />
        <PhraseCheck text={era.heading} phrases={era.highlights} />
        <TextAreaField label="Paragraph" path={["nerc", "eraDifference", "body"]} rows={6} />
      </SectionCard>

      <SectionCard title="Capacity vs. energy" description="Home · the lines that play over the single bar and the row of hourly bars">
        <FieldGrid>
          <TextField label="Capacity line" path={["nercFragments", "capacityLine"]} />
          <TextField label="Single bar label" path={["nercFragments", "pointInTime"]} />
          <TextField label="Energy line" path={["nercFragments", "energyLine"]} />
          <TextField label="Hourly bars label" path={["nercFragments", "everyHour"]} />
        </FieldGrid>
        <TextField label="Closing statement" path={["fragments", "enoughEnergy"]} hint="Shown in fern above the hourly bars." />
      </SectionCard>

      <SectionCard title="Call to action" description="Home · the paragraph that ends the story">
        <TextAreaField label="Paragraph" path={["hourlyCta", "body"]} rows={5} />
        <StringListField
          label="Highlighted phrases"
          path={["hourlyCta", "highlights"]}
          itemLabel="Phrase"
          addLabel="Add phrase"
          hint="Phrases from the paragraph that light up in fern green. Copy them exactly."
        />
        <PhraseCheck text={cta.body} phrases={cta.highlights} />
        <ButtonField title="Button" path={["hourlyCta", "button"]} className="lg:max-w-xl" />
      </SectionCard>
    </>
  );
}
