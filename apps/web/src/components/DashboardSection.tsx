import type { TokenMapping } from "@ttc/core";
import type { MappingTab, MappingTabItem } from "../converter/types";
import { CodeOutputPanel } from "./CodeOutputPanel";
import { MappingRow } from "./MappingRow";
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
    <section className="dashboard">
      <StatsCards mappings={mappings} />

      <section className="panel export-panel">
        <div>
          <h2>2. Review generated output</h2>
          <p>CSS comes from Style Dictionary. Tailwind config comes from shared mapping logic.</p>
        </div>
        <div className="export-actions">
          <button className="button" onClick={() => downloadText("tokens.css", cssOutput)}>
            Export CSS variables
          </button>
          <button className="button" onClick={() => downloadText("tailwind.css", configOutput)}>
            Export Tailwind config
          </button>
        </div>
      </section>

      <section className="panel split-panel">
        <CodeOutputPanel
          title="Generated CSS variables"
          subtitle="Built on the server with Style Dictionary."
          content={cssOutput}
        />
        <CodeOutputPanel
          title="Generated Tailwind config"
          subtitle="Derived from the editable mapping review."
          content={configOutput}
        />
      </section>

      <section className="panel mapping-panel">
        <div className="section-heading">
          <h2>3. Mapping review</h2>
          <p>Use tabs to review token categories. Changes are reflected in the exported file.</p>
        </div>
        <MappingTabs tabs={availableTabs} activeTab={activeTab} onSetActiveTab={onSetActiveTab} />
        <div className="mapping-list">
          {visibleMappings.map((mapping) => (
            <MappingRow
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
