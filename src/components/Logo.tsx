export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="logo-mark">
      <rect width="40" height="40" rx="11" fill="#c8ff2e" />
      <path d="M11 9v22h5v-8.2l7.8 8.2H30L20.4 20 29.4 9h-6.2L16 18.2V9z" fill="#07090b" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="wordmark">
      KEEP YOUR <span className="lime">FEE</span>
    </span>
  );
}
