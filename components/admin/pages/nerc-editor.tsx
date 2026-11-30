"use client";
import { PAGE_MEDIA } from "@/lib/admin/sections";
import { EditorPage, SectionPanel, SectionTabs } from "@/components/admin/editor/editor";
import { FieldGrid, SectionCard, StringListField, TextAreaField, TextField } from "@/components/admin/editor/fields";
import { MediaGrid } from "@/components/admin/editor/media";
import { where } from "./shared";

export function NercEditor() {
  return (
    <EditorPage page="nerc" media={PAGE_MEDIA.nerc}>
      <SectionTabs>
        <SectionPanel id="hero">
          <SectionCard title="Hero" description={where("nerc", "hero")}>
            <FieldGrid>
              <TextField label="Page title" path={["nerc", "title"]} />
              <TextField label="Date label" path={["nercFragments", "asOf"]} hint="Must match the start of the line below." />
            </FieldGrid>
            <TextAreaField label="Requirement line" path={["nercFragments", "requireLine"]} rows={3} />
          </SectionCard>
        </SectionPanel>

        <SectionPanel id="requirements">
          <SectionCard title="New BAL-007-1 Requirements" description={where("nerc", "requirements")}>
            <TextField label="Heading" path={["nerc", "requirements", "heading"]} className="md:max-w-md" />
            <TextAreaField label="Introduction" path={["nerc", "requirements", "intro"]} rows={3} hint="Ends with “…that account for”, followed by the list below." />
            <StringListField label="What ERAs must account for" path={["nerc", "requirements", "accountFor"]} itemLabel="Requirement" multiline fixed />
            <TextAreaField label="Scenarios paragraph" path={["nerc", "requirements", "scenariosIntro"]} rows={4} />
            <StringListField
              label="Stress scenarios"
              path={["nerc", "requirements", "stressScenarios"]}
              itemLabel="Scenario"
              fixed
              hint="Four scenarios, drawn around the Base Scenario (also on the FEST page)."
            />
            <TextField label="EEA statement" path={["fragments", "eeaForecast"]} />
          </SectionCard>
        </SectionPanel>

        <SectionPanel id="difference">
          <SectionCard title="How ERAs differ from existing studies" description={where("nerc", "difference")}>
            <TextField label="Heading" path={["nerc", "eraDifference", "heading"]} />
            <StringListField
              label="Highlighted words in the heading"
              path={["nerc", "eraDifference", "highlights"]}
              itemLabel="Phrase"
              addLabel="Add phrase"
              hint="Set in fern green. Copy them exactly as they appear in the heading."
            />
            <TextAreaField label="Paragraph" path={["nerc", "eraDifference", "body"]} rows={6} />
            <FieldGrid>
              <TextField label="Capacity line" path={["nercFragments", "capacityLine"]} />
              <TextField label="Energy line" path={["nercFragments", "energyLine"]} />
              <TextField label="“Point in time” label" path={["nercFragments", "pointInTime"]} />
              <TextField label="“Every hour” label" path={["nercFragments", "everyHour"]} />
            </FieldGrid>
          </SectionCard>
        </SectionPanel>

        <SectionPanel id="festEra">
          <SectionCard title="FernGrid Energy and ERAs" description={where("nerc", "festEra")}>
            <TextField label="Heading" path={["nerc", "festAndEra", "heading"]} />
            <TextAreaField label="Paragraph" path={["nerc", "festAndEra", "body"]} rows={6} hint="Its first sentence is also the FEST page's search description." />
            <StringListField label="What FEST accounts for" path={["nercFragments", "festFactors"]} itemLabel="Factor" fixed hint="Also listed on the FEST page." />
            <FieldGrid>
              <TextField label="Dispatch label" path={["nercFragments", "dispatches"]} />
              <TextField label="Emergencies label" path={["nercFragments", "emergencies"]} />
            </FieldGrid>
          </SectionCard>
        </SectionPanel>

        <SectionPanel id="highlights">
          <SectionCard title="Scenario labels" description={where("nerc", "highlights")}>
            <FieldGrid>
              <TextField label="Base scenario" path={["nercFragments", "baseScenario"]} />
              <TextField label="Base scenario note" path={["nercFragments", "expected"]} />
              <TextField label="Stress label" path={["nercFragments", "stress"]} />
              <TextField label="Contingency label" path={["nercFragments", "contingencies"]} />
              <TextField label="“That account for” label" path={["nercFragments", "accountFor"]} />
              <TextField label="EEA phrase (short)" path={["nercFragments", "eeaShort"]} />
              <TextField label="EEA phrase (long)" path={["nercFragments", "eea"]} />
            </FieldGrid>
          </SectionCard>
        </SectionPanel>

        <SectionPanel id="media">
          <MediaGrid keys={PAGE_MEDIA.nerc} />
        </SectionPanel>
      </SectionTabs>
    </EditorPage>
  );
}
