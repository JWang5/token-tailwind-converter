import type { TokenMapping } from "@ttc/core";

interface MappingRowProps {
  mapping: TokenMapping;
  onUpdateThemeKey: (cssVarName: string, themeKey: string) => void;
}

export function MappingRow({ mapping, onUpdateThemeKey }: MappingRowProps) {
  return (
    <div className="mapping-row">
      <span className="mapping-token-label">{mapping.path.join("/")}</span>
      <div className="mapping-detail-row">
        <span className="mapping-field-label">CSS</span>
        <span className="mapping-css-var">{mapping.cssVarName}</span>
      </div>
      <div className="mapping-detail-row">
        <span className="mapping-field-label">Tailwind</span>
        <input
          className="mapping-theme-input"
          value={mapping.themeKey}
          onChange={(event) => onUpdateThemeKey(mapping.cssVarName, event.target.value)}
        />
      </div>
      <div className="mapping-detail-row">
        <span className="mapping-field-label">Value</span>
        <div className="mapping-value">
          {mapping.type === "color" ? (
            <span className="mapping-color-dot" style={{ backgroundColor: String(mapping.value) }} />
          ) : null}
          <span className="mapping-value-text">{String(mapping.value)}</span>
        </div>
      </div>
    </div>
  );
}
