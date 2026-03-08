interface CodeOutputPanelProps {
  title: string;
  subtitle: string;
  content: string;
}

export function CodeOutputPanel({ title, subtitle, content }: CodeOutputPanelProps) {
  return (
    <div className="panel-column">
      <div className="section-heading">
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>
      <pre className="code-block">{content}</pre>
    </div>
  );
}
