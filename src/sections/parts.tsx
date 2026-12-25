import { type ReactNode, type RefObject } from 'react';

export type ToastTone = 'lime' | 'coral' | 'plain';

/* ------------------------------------------------------------------ */
/* Shared bits                                                         */
/* ------------------------------------------------------------------ */

export function SectionHead({
  num,
  kicker,
  title,
  note,
  headRef,
}: {
  num: string;
  kicker: string;
  title: ReactNode;
  note?: ReactNode;
  headRef: RefObject<HTMLDivElement>;
}) {
  return (
    <div className="sec-head reveal" ref={headRef}>
      <div className="sec-kicker mono">
        <span className="sec-num">{num}</span> / {kicker}
      </div>
      <h2>{title}</h2>
      {note && <p className="sec-note">{note}</p>}
    </div>
  );
}

export function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2.5 8.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
