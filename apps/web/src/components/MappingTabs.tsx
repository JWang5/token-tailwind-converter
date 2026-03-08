import type { MappingTab, MappingTabItem } from "../converter/types";

interface MappingTabsProps {
  tabs: MappingTabItem[];
  activeTab: MappingTab;
  onSetActiveTab: (tab: MappingTab) => void;
}

export function MappingTabs({ tabs, activeTab, onSetActiveTab }: MappingTabsProps) {
  return (
    <div className="mb-md flex flex-wrap gap-lg" role="tablist" aria-label="Token categories">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          className={`cursor-pointer rounded-full border px-lg py-xs text-sm font-semibold ${
            activeTab === tab.id
              ? "border-text bg-text text-panel"
              : "border-border bg-field-background text-text"
          }`}
          aria-selected={activeTab === tab.id}
          onClick={() => onSetActiveTab(tab.id)}
        >
          {tab.label} ({tab.count})
        </button>
      ))}
    </div>
  );
}


