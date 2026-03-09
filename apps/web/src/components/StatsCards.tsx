import type { TokenMapping } from "token-tailwind";

export function StatsCards({ mappings }: { mappings: TokenMapping[] }) {
  return (
    <div className="grid grid-cols-3 gap-md max-[900px]:grid-cols-1">
      <article className="rounded-2xl border border-border bg-panel p-lg">
        <span className="mb-xs block">Parsed tokens</span>
        <strong className="text-3xl">{mappings.length}</strong>
      </article>
      <article className="rounded-2xl border border-border bg-panel p-lg">
        <span className="mb-xs block">CSS variables</span>
        <strong className="text-3xl">{mappings.length}</strong>
      </article>
      <article className="rounded-2xl border border-border bg-panel p-lg">
        <span className="mb-xs block">Tailwind keys</span>
        <strong className="text-3xl">{mappings.filter((item) => item.category !== "extend").length}</strong>
      </article>
    </div>
  );
}


