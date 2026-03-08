import type { TokenMapping } from "@ttc/core";
import type { MappingTab, MappingTabItem } from "../converter/types";
import { CodeOutputPanel } from "./CodeOutputPanel";
import { MappingItem } from "./MappingItem";
import { MappingTabs } from "./MappingTabs";
import { StatsCards } from "./StatsCards";

interface DashboardSectionProps {
  mappings: TokenMapping[];
  cssOutput: string;
  configOutput: string;
  activeTab: MappingTab;
  availableTabs: MappingTabItem[];
  visibleMappings: TokenMapping[];
  onSetActiveTab: (tab: MappingTab) => void;
  onUpdateThemeKey: (cssVarName: string, themeKey: string) => void;
}

const panelBase =
  "mt-xl rounded-3xl border border-border bg-panel shadow-panel";

export function DashboardSection({
  mappings,
  cssOutput,
  configOutput,
  activeTab,
  availableTabs,
  visibleMappings,
  onSetActiveTab,
  onUpdateThemeKey
}: DashboardSectionProps) {
  return (
    <section className="mt-xl">
      <StatsCards mappings={mappings} />

      <section className={`${panelBase} p-xl`}>
        <div>
          <h2 className="text-xl font-semibold">2. Review generated output</h2>
          <p className="text-text-muted">CSS comes from Style Dictionary. Tailwind config comes from shared mapping logic.</p>
        </div>
        <div className="mt-md flex flex-wrap gap-sm">
          <button
            className="cursor-pointer rounded-full border-0 bg-primary px-lg py-sm text-panel"
            onClick={() => downloadText("tokens.css", cssOutput)}
          >
            Export CSS variables
          </button>
          <button
            className="cursor-pointer rounded-full border-0 bg-primary px-lg py-sm text-panel"
            onClick={() => downloadText("tailwind.css", configOutput)}
          >
            Export Tailwind CSS
          </button>
        </div>
      </section>

      <section className={`${panelBase} mt-xl grid overflow-hidden [grid-template-columns:repeat(2,minmax(0,1fr))] max-[900px]:grid-cols-1`}>
        <div className="border-r border-border max-[900px]:border-b max-[900px]:border-r-0">
          <CodeOutputPanel
            title="Generated CSS variables"
            subtitle="Built on the server with Style Dictionary."
            content={cssOutput}
          />
        </div>
        <CodeOutputPanel
          title="Generated Tailwind config"
          subtitle="Derived from the editable mapping review."
          content={configOutput}
        />
      </section>

      <section className={`${panelBase} p-xl`}>
        <div className="mb-md">
          <h2 className="text-xl font-semibold">3. Mapping review</h2>
          <p className="text-text-muted">Use tabs to review token categories. Changes are reflected in the exported file.</p>
        </div>
        <MappingTabs tabs={availableTabs} activeTab={activeTab} onSetActiveTab={onSetActiveTab} />
        <div className="grid grid-cols-2 gap-md max-[900px]:grid-cols-1">
          {visibleMappings.map((mapping) => (
            <MappingItem
              key={mapping.cssVarName}
              mapping={mapping}
              onUpdateThemeKey={onUpdateThemeKey}
            />
          ))}
        </div>
      </section>
    </section>
  );
}

function downloadText(fileName: string, content: string) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}
