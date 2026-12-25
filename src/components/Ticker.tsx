export function Ticker({
  items,
  className = '',
  duration = 40,
}: {
  items: string[];
  className?: string;
  duration?: number;
}) {
  const group = (hidden: boolean) => (
    <div className="ticker-group" aria-hidden={hidden || undefined}>
      {items.map((item, i) => (
        <span className="ticker-item" key={i}>
          {item}
        </span>
      ))}
    </div>
  );
  return (
    <div className={`ticker ${className}`} style={{ ['--ticker-dur' as string]: `${duration}s` }}>
      <div className="ticker-track">
        {group(false)}
        {group(true)}
      </div>
    </div>
  );
}
