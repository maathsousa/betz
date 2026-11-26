/** O Z da Netz: duas peças com degrau, separadas por um vão. */
export const Z_TOP = "M309 279H689V324L641 380H383L427 330H309Z";
export const Z_BOTTOM = "M353 614H611L567 664H689V715H305V670Z";

export function ZMark({ className }: { className?: string }) {
  return (
    <svg viewBox="300 274 394 446" className={className} aria-hidden="true">
      <path className="z" d={Z_TOP} />
      <path className="z" d={Z_BOTTOM} />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="wordmark" aria-label="Betz">
      BET
      <ZMark />
    </span>
  );
}
