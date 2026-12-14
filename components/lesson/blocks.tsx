import type { Block } from "@/lib/curriculum/types";
import { Callout } from "@/components/ui/primitives";

export function BlockView({ block }: { block: Block }) {
  switch (block.kind) {
    case "prose":
      return <p>{block.text}</p>;
    case "heading":
      return <h3 className="section-h">{block.text}</h3>;
    case "list":
      return (
        <ul className="bullet">
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      );
    case "formula":
      return (
        <figure className="formula">
          <span className="eyebrow dim">{block.label}</span>
          <code>{block.expression}</code>
          {block.note ? <figcaption>{block.note}</figcaption> : null}
        </figure>
      );
    case "callout":
      return (
        <Callout tone={block.tone} title={block.title}>
          {block.text}
        </Callout>
      );
    case "table":
      return (
        <figure className="table-wrap">
          <table className="data-table">
            {block.caption ? <caption>{block.caption}</caption> : null}
            <thead>
              <tr>
                {block.columns.map((c) => (
                  <th key={c} scope="col">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </figure>
      );
    case "flow":
      return (
        <figure className="flow-figure">
          <span className="eyebrow dim">{block.title}</span>
          <ol className="flow">
            {block.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </figure>
      );
    case "code":
      return (
        <figure className="code">
          {block.caption ? <figcaption>{block.caption}</figcaption> : null}
          <pre>
            <code>{block.code}</code>
          </pre>
        </figure>
      );
    case "compare":
      return (
        <figure className="table-wrap">
          <table className="data-table compare-table">
            <thead>
              <tr>
                <th scope="col">{block.leftTitle}</th>
                <th scope="col">{block.rightTitle}</th>
                <th scope="col">Why it matters</th>
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, i) => (
                <tr key={i}>
                  <td>{row[0]}</td>
                  <td>{row[1]}</td>
                  <td className="muted-cell">{row[2]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </figure>
      );
    case "tryIt":
      // Rendered by the learning room, which owns the simulator instance.
      return null;
    default:
      return null;
  }
}
