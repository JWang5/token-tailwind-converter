import type { TokenMapping } from "@ttc/core";

export function StatsCards({ mappings }: { mappings: TokenMapping[] }) {
  return (
    <div className="stats-grid">
      <article className="stat-card">
        <span className="stat-label">Parsed tokens</span>
        <strong>{mappings.length}</strong>
      </article>
      <article className="stat-card">
        <span className="stat-label">CSS variables</span>
        <strong>{mappings.length}</strong>
      </article>
      <article className="stat-card">
        <span className="stat-label">Tailwind keys</span>
        <strong>{mappings.filter((item) => item.category !== "extend").length}</strong>
      </article>
    </div>
  );
}
