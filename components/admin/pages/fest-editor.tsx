"use client";
import { PAGE_MEDIA } from "@/lib/admin/sections";
import { EditorPage, SectionPanel, SectionTabs, useEditor } from "@/components/admin/editor/editor";
import { FieldGrid, ObjectListField, SectionCard, StringListField, TextAreaField, TextField } from "@/components/admin/editor/fields";
import { MediaGrid } from "@/components/admin/editor/media";
import { Badge } from "@/components/admin/ui/badge";
import { Label } from "@/components/admin/ui/label";
import { Switch } from "@/components/admin/ui/switch";
import type { Path } from "@/lib/admin/utils";
import { where } from "./shared";

type Pkg = { id: string; title: string; featured?: boolean; items: string[]; label: string; body: string };
type ModelNode = { id: string; title: string; items: string[] };

export function FestEditor() {
  return (
    <EditorPage page="fest" media={PAGE_MEDIA.fest}>
      <SectionTabs>
        <SectionPanel id="hero">
          <SectionCard title="Hero" description={where("fest", "hero")}>
            <FieldGrid>
              <TextField label="Product name" path={["festPage", "title"]} />
              <TextField label="Acronym" path={["festPage", "acronym"]} hint="Also the page's title in browser tabs." />
            </FieldGrid>
            <TextField label="Main heading (H1)" path={["festPage", "heading"]} hint="Read by search engines and screen readers; not shown on screen (the expanding FEST title shows instead)." />
            <TextField label="Pricing call to action" path={["festPage", "pricingCta"]} />
          </SectionCard>
        </SectionPanel>

        <SectionPanel id="benefits">
          <SectionCard title="Built for Near-Term ERAs" description={where("fest", "benefits")}>
            <TextField label="Heading" path={["festPage", "benefits", "heading"]} className="md:max-w-md" />
            <TextAreaField label="What FEST does" path={["festPage", "benefits", "dispatch"]} rows={5} />
            <TextAreaField label="Fuel tracking" path={["festPage", "benefits", "fuel"]} rows={5} />
            <TextField label="Fuel delivery label" path={["festPage", "benefits", "fuelDelivery"]} className="md:max-w-sm" />
          </SectionCard>
        </SectionPanel>

        <SectionPanel id="scenarios">
          <SectionCard title="Requirements & Scenarios" description={where("fest", "scenarios")}>
            <TextField label="Heading" path={["festPage", "modelHeading"]} />
            <TextAreaField label="Requirements paragraph" path={["festPage", "requirementsIntro"]} rows={4} />
            <StringListField label="Requirement boxes" path={["festPage", "requirementBoxes"]} itemLabel="Box" fixed hint="Four boxes around the Base Scenario." />
          </SectionCard>
        </SectionPanel>

        <SectionPanel id="model">
          <SectionCard title="FEST Data Model" description={where("fest", "model")}>
            <ObjectListField<ModelNode>
              path={["festModel"]}
              fixed
              hint="Seven groups, placed in the diagram by position."
              itemTitle={(n) => n.title || "Group"}
              renderItem={(p) => (
                <>
                  <TextField label="Group name" path={[...p, "title"]} className="md:max-w-md" />
                  <StringListField label="Inputs" path={[...p, "items"]} itemLabel="Input" />
                </>
              )}
            />
          </SectionCard>
        </SectionPanel>

        <SectionPanel id="packages">
          <SectionCard title="Our Packages" description={where("fest", "packages")}>
            <TextField label="Heading" path={["festPage", "packagesHeading"]} className="md:max-w-md" />
            <ObjectListField<Pkg>
              path={["festPage", "packages"]}
              fixed
              itemTitle={(p) => (
                <span className="flex items-center gap-2">
                  {p.title || "Package"}
                  {p.featured && <Badge>Featured</Badge>}
                </span>
              )}
              renderItem={(p) => <PackageFields path={p} />}
            />
          </SectionCard>
        </SectionPanel>

        <SectionPanel id="media">
          <MediaGrid keys={PAGE_MEDIA.fest} />
        </SectionPanel>
      </SectionTabs>
    </EditorPage>
  );
}

function PackageFields({ path }: { path: Path }) {
  const { get, update } = useEditor();
  const featured = Boolean(get([...path, "featured"]));
  return (
    <>
      <FieldGrid>
        <TextField label="Card title" path={[...path, "title"]} />
        <TextField label="Description label" path={[...path, "label"]} />
      </FieldGrid>
      <StringListField label="Card bullets" path={[...path, "items"]} itemLabel="Bullet" />
      <TextAreaField label="Description" path={[...path, "body"]} rows={5} />
      <div className="flex items-center gap-2.5">
        <Switch checked={featured} onCheckedChange={(v) => update([...path, "featured"], v || undefined)} id={`featured-${path.join("-")}`} />
        <Label htmlFor={`featured-${path.join("-")}`} className="text-[13px]">
          Feature this package
        </Label>
      </div>
    </>
  );
}
