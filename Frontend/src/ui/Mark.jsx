/** The logo: a tile with one run of glaze. */
export default function Mark({ size = 28 }) {
  return <svg className="mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="var(--foot)" /><path d="M0 7a7 7 0 0 1 7-7h18a7 7 0 0 1 7 7v11c-3 0-4 .5-4.6 3-.6 3-3.700 3-4.300 0-.5-2.300-1.600-2.700-4-2.700-3 0-3.200 1.700-3.600 5.500-.4 4.200-4.900 4.200-5.300 0-.4-3.600-1-4.800-4.200-4.800H0z" fill="var(--mint)" /><path d="M5 9c0-3 1.500-4.500 5-4.500" fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth="2.200" strokeLinecap="round" /></svg>;
}
