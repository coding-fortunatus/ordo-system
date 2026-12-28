/** Sits beside every loop. Hidden when the visitor's device asks for less movement, as nothing moves then. */
export function PauseButton({ paused, onToggle, of }: { paused: boolean; onToggle: () => void; of: string }) {
  return (
    <button type="button" className="v2-pause" onClick={onToggle}>
      {paused ? "Play" : "Pause"}
      <span className="v2-sr-only"> {of}</span>
    </button>
  );
}
