export default function Loading() {
  return (
    <div className="stack" aria-busy="true" aria-live="polite">
      <span className="eyebrow">LOADING</span>
      <div className="panel stack-sm">
        <div className="skeleton" style={{ height: 26, width: "42%" }} />
        <div className="skeleton" style={{ height: 14, width: "78%" }} />
        <div className="skeleton" style={{ height: 14, width: "64%" }} />
      </div>
      <div className="grid-2">
        <div className="panel stack-sm">
          <div className="skeleton" style={{ height: 14, width: "35%" }} />
          <div className="skeleton" style={{ height: 90 }} />
        </div>
        <div className="panel stack-sm">
          <div className="skeleton" style={{ height: 14, width: "45%" }} />
          <div className="skeleton" style={{ height: 90 }} />
        </div>
      </div>
    </div>
  );
}
