export const TAB_ORDER = [
  "all",
  "fontSize",
  "color",
  "spacing",
  "borderRadius",
  "boxShadow",
  "opacity",
  "misc"
] as const;

export type MappingTab = (typeof TAB_ORDER)[number];

export interface MappingTabItem {
  id: MappingTab;
  label: string;
  count: number;
}

export function getTabLabel(tab: MappingTab): string {
  switch (tab) {
    case "all":
      return "All tokens";
    case "fontSize":
      return "Typography";
    case "color":
      return "Colors";
    case "spacing":
      return "Spacing";
    case "borderRadius":
      return "Radius";
    case "boxShadow":
      return "Shadows";
    case "opacity":
      return "Opacity";
    default:
      return "Other tokens";
  }
}
