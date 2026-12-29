export default function HistorySkeleton() {
  return (
    <ul className="tapes" aria-label="Loading history">
      {Array.from({ length: 5 }, (_, i) => (
        <li key={i} className="tape">
          <div className="skeleton tape-art" />
          <div className="tape-info"><div className="skeleton line" /><div className="skeleton line short" /></div>
          <div className="tape-state"><div className="skeleton line" /></div>
        </li>
      ))}
    </ul>
  );
}
