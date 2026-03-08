import { useId, useState } from "react";

interface CodeOutputPanelProps {
  title: string;
  subtitle: string;
  content: string;
  defaultExpanded?: boolean;
}

export function CodeOutputPanel({
  title,
  subtitle,
  content,
  defaultExpanded = true
}: CodeOutputPanelProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const panelId = useId();

  return (
    <div className="p-xl">
      <button
        type="button"
        className="mb-sm flex w-full items-center justify-between text-left"
        onClick={() => setExpanded((value) => !value)}
        aria-expanded={expanded}
        aria-controls={panelId}
      >
        <h2 className="text-xl font-semibold">{title}</h2>
        <span className="text-xl text-text-muted cursor-pointer">{expanded ? "−" : "+"}</span>
      </button>
      <div className="mb-md">
        <p className="text-text-muted">{subtitle}</p>
      </div>
      <pre
        id={panelId}
        hidden={!expanded}
        className="m-0 min-h-[360px] overflow-auto rounded-md bg-code-background p-lg font-mono text-xs leading-[1.6] text-text-inverted"
      >
        {content}
      </pre>
    </div>
  );
}
