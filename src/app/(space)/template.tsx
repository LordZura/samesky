/**
 * Page transitions, for free.
 *
 * A template remounts on every navigation, so the CSS entrance animation on
 * this wrapper replays each time without a single line of JavaScript or an
 * animation library. Reduced motion collapses it to nothing.
 */
export default function SpaceTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>
}
