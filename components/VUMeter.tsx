export default function VUMeter({ value, label }: { value: number; label: string }) {
  const angle = -50 + Math.max(0, Math.min(100, value));
  return (
    <div className="vu" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)} aria-label={label}>
      <svg viewBox="0 0 200 110" aria-hidden>
        <path d="M27 79 A95 95 0 0 1 173 79" className="vu-arc" />
        <path d="M149 63 A95 95 0 0 1 173 79" className="vu-arc vu-hot" />
        {Array.from({ length: 11 }, (_, i) => (
          <line key={i} x1="100" y1="42" x2="100" y2="50" className="vu-tick" transform={`rotate(${-50 + i * 10} 100 140)`} />
        ))}
        <text x="100" y="80" textAnchor="middle" className="vu-text">{Math.round(value)}%</text>
        <line x1="100" y1="140" x2="100" y2="40" className="vu-needle" style={{ transform: `rotate(${angle}deg)` }} />
      </svg>
      <span className="vu-label">{label}</span>
    </div>
  );
}
