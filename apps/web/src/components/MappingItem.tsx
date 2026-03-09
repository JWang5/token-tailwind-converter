import { useEffect, useState } from "react";
import type { TokenMapping } from "token-tailwind";

interface MappingItemProps {
  mapping: TokenMapping;
  onUpdateThemeKey: (cssVarName: string, themeKey: string) => void;
}

export function MappingItem({ mapping, onUpdateThemeKey }: MappingItemProps) {
  const [themeKeyInput, setThemeKeyInput] = useState(mapping.themeKey);

  useEffect(() => {
    setThemeKeyInput(mapping.themeKey);
  }, [mapping.themeKey]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (themeKeyInput !== mapping.themeKey) {
        onUpdateThemeKey(mapping.cssVarName, themeKeyInput);
      }
    }, 300);

    return () => window.clearTimeout(timer);
  }, [mapping.cssVarName, mapping.themeKey, onUpdateThemeKey, themeKeyInput]);

  return (
    <div className="grid gap-sm rounded-2xl border border-border p-xl">
      <span className="inline-flex w-fit rounded-full bg-secondary px-md py-2xs text-sm font-semibold tracking-[0.02em] text-primary">
        {mapping.path.join("/")}
      </span>
      <div className="grid items-center gap-x-lg gap-y-xs grid-cols-[100px_minmax(0,1fr)] max-[900px]:grid-cols-1 max-[900px]:gap-2xs">
        <span className="text-md font-semibold leading-none text-text-muted">CSS</span>
        <span className="font-mono text-md font-semibold text-text">{mapping.cssVarName}</span>
      </div>
      <div className="grid items-center gap-x-lg gap-y-xs grid-cols-[100px_minmax(0,1fr)] max-[900px]:grid-cols-1 max-[900px]:gap-2xs">
        <span className="text-md font-semibold leading-none text-text-muted">Tailwind</span>
        <input
          className="w-full max-w-[560px] rounded-md border border-border bg-field-background px-xl py-xs font-mono text-md text-input-text outline-none focus:border-primary"
          value={themeKeyInput}
          onChange={(event) => setThemeKeyInput(event.target.value)}
        />
      </div>
      <div className="grid items-center gap-x-lg gap-y-xs grid-cols-[100px_minmax(0,1fr)] max-[900px]:grid-cols-1 max-[900px]:gap-2xs">
        <span className="text-md font-semibold leading-none text-text-muted">CSS Value</span>
        <div className="inline-flex items-center gap-sm">
          {mapping.type === "color" ? (
            <span
              className="size-5 shrink-0 rounded-full border border-border"
              style={{ backgroundColor: String(mapping.value) }}
            />
          ) : null}
          <span className="text-md font-semibold text-text">{String(mapping.value)}</span>
        </div>
      </div>
    </div>
  );
}
