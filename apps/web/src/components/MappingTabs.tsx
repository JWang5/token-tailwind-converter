import type { MappingTab, MappingTabItem } from "../converter/types";

interface MappingTabsProps {
  tabs: MappingTabItem[];
  activeTab: MappingTab;
  onSetActiveTab: (tab: MappingTab) => void;
}

export function MappingTabs({ tabs, activeTab, onSetActiveTab }: MappingTabsProps) {
  return (
    <div className="mapping-tabs" role="tablist" aria-label="Token categories">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          className={`mapping-tab${activeTab === tab.id ? " is-active" : ""}`}
          aria-selected={activeTab === tab.id}
          onClick={() => onSetActiveTab(tab.id)}
        >
          {tab.label} ({tab.count})
        </button>
      ))}
    </div>
  );
}
