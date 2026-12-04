/** One stroke icon set (24px grid, 2.4 stroke), so arrows and marks share a weight. */
const PATHS = {
  right: 'M4 12h15M13 6l6 6-6 6',
  left: 'M20 12H5M11 6l-6 6 6 6',
  up: 'M12 20V5M6 11l6-6 6 6',
  external: 'M8 16 17 7M9 7h8v8',
  close: 'M6 6l12 12M18 6 6 18',
};

/** Decorative icon: the control's text or aria-label carries the meaning. */
export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={PATHS[name]} />
    </svg>
  );
}
