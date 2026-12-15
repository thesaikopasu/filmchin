/**
 * Ambient background layer: slow-drifting deep green / purple glows and,
 * on desktop, faint light streaks at the sides.
 *
 * Pure CSS (radial gradients + transform/opacity keyframes in globals.css):
 * no images, no JS, no canvas — cheap on weak phones and networks.
 * Fixed, behind content (z-0, content wrapper is z-10), pointer-events
 * none, and it clips its own overflow so it can never cause scrollbars.
 * prefers-reduced-motion turns the animation off in globals.css.
 */
export default function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Aurora glows */}
      <div className="ambient-orb ambient-orb-green" />
      <div className="ambient-orb ambient-orb-purple" />
      <div className="ambient-orb ambient-orb-deep" />

      {/* Desktop side streaks: soft vertical light at the edges */}
      <div className="ambient-streak ambient-streak-start" />
      <div className="ambient-streak ambient-streak-end" />

      {/* Vignette to keep edges calm and text readable */}
      <div className="ambient-vignette" />
    </div>
  );
}
