/**
 * The Manan mark. The Devanagari म (and the full मनन wordmark) come from the
 * project's own Tiro Devanagari outlines, so the mark is the same type system as
 * the site; the headstroke that joins the letters is drawn as a fountain pen.
 * Flat vector, two inks plus one accent, no gradients, shadows or glow.
 */

export function MananMark({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      focusable="false"
      viewBox="-48 -34 740 706"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M78 310H132L133 545H6L-28 610V620H606L640 555V545H523L525 -10H515L435 42L436 235H217V163Q217 138 194 138Q179 138 155.5 153.5Q132 169 108.5 193.0Q85 217 69.0 242.5Q53 268 53 287Q53 296 59.0 303.0Q65 310 78 310ZM439 545H215L216 310H437Z" fill="var(--ink)" transform="matrix(1 0 0 -1 0 620)" />
      <path d="M0.0 -6 H526.0 V82.0 H0.0 A44.0 44.0 0 0 1 0.0 -6 Z" fill="var(--indigo)" />
      <path d="M526.0 -6 L680.0 38.0 L526.0 82.0 Z" fill="var(--indigo)" />
      <rect fill="var(--saffron)" height="84.0" width="22.0" x="57.2" y="-4.0" />
      <circle cx="473.2" cy="38.0" fill="var(--paper)" r="7.5" />
      <rect fill="var(--paper)" height="3.2" width="110.9" x="484.2" y="36.4" />
    </svg>
  );
}

export function MananWordmark({ className }: { className?: string }) {
  return (
    <svg
      aria-label="Manan"
      className={className}
      role="img"
      viewBox="-50 -34 1944 706"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g fill="var(--ink)" transform="matrix(1 0 0 -1 0 620)">
        <path d="M78 310H132L133 545H6L-28 610V620H606L640 555V545H523L525 -10H515L435 42L436 235H217V163Q217 138 194 138Q179 138 155.5 153.5Q132 169 108.5 193.0Q85 217 69.0 242.5Q53 268 53 287Q53 296 59.0 303.0Q65 310 78 310ZM439 545H215L216 310H437Z" />
        <path d="M598 545H481L483 -10H473L393 42L395 293H219Q219 235 213.0 212.0Q207 189 184 189Q163 189 139.0 202.0Q115 215 94.5 236.0Q74 257 61.0 282.0Q48 307 48 330Q48 358 70.5 364.5Q93 371 132 371Q150 371 191.0 370.5Q232 370 285.5 368.5Q339 367 395 366L397 545H6L-28 610V620H564L598 555Z" transform="translate(612 0)" />
        <path d="M598 545H481L483 -10H473L393 42L395 293H219Q219 235 213.0 212.0Q207 189 184 189Q163 189 139.0 202.0Q115 215 94.5 236.0Q74 257 61.0 282.0Q48 307 48 330Q48 358 70.5 364.5Q93 371 132 371Q150 371 191.0 370.5Q232 370 285.5 368.5Q339 367 395 366L397 545H6L-28 610V620H564L598 555Z" transform="translate(1224 0)" />
      </g>
      <path d="M0.0 -6 H1680.0 V82.0 H0.0 A44.0 44.0 0 0 1 0.0 -6 Z" fill="var(--indigo)" />
      <path d="M1680.0 -6 L1834.0 38.0 L1680.0 82.0 Z" fill="var(--indigo)" />
      <rect fill="var(--saffron)" height="84.0" width="22.0" x="57.2" y="-4.0" />
      <circle cx="1627.2" cy="38.0" fill="var(--paper)" r="7.5" />
      <rect fill="var(--paper)" height="3.2" width="110.9" x="1638.2" y="36.4" />
    </svg>
  );
}
