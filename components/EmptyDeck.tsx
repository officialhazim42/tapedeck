export default function EmptyDeck({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="empty">
      <svg viewBox="0 0 240 120" width="240" height="120" aria-hidden>
        <rect x="4" y="4" width="232" height="112" rx="10" className="e-body" />
        <rect x="30" y="20" width="180" height="62" rx="6" className="e-window" />
        {[78, 162].map((x) => (
          <g key={x}>
            <circle cx={x} cy="51" r="21" className="e-hub" />
            <circle cx={x} cy="51" r="7" className="e-window" />
            <path d={`M${x} 44v-7M${x + 6} 55l6 4M${x - 6} 55l-6 4`} className="e-spoke" />
          </g>
        ))}
        {[60, 92, 124, 156].map((x) => <rect key={x} x={x} y="94" width="24" height="12" rx="3" className="e-hub" />)}
      </svg>
      <p><strong>{title}</strong></p>
      <p className="muted">{hint}</p>
    </div>
  );
}
