import Link from "next/link";

export default function NotFound() {
  return (
    <div className="panel stack">
      <span className="eyebrow">404 · UNCHARTED</span>
      <h1 className="page-title">No such node in the dependency graph</h1>
      <p>
        The route you asked for is not a topic, an assessment or a page in this build. The world map lists everything that
        exists, with the prerequisite for each topic.
      </p>
      <div className="row">
        <Link href="/worlds" className="button">
          Open the world map
        </Link>
        <Link href="/" className="button secondary">
          Control deck
        </Link>
      </div>
    </div>
  );
}
