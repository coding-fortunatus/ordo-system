import { useEffect, useId, useRef } from "react";
import { prefersStill } from "../motion/onScroll";

const GAP = 8;
/** Seconds. The green seat comes last. */
const SIGNAL_AT = 2.6;
const GROW = 0.45;
const END = SIGNAL_AT + GROW;

const arrive = (t: number) => (t >= 1 ? 1 : t <= 0 ? 0 : 1 - 2 ** (-10 * t));

/** The same "random" delay for a seat every time it is drawn. */
function scatter(i: number): number {
  const x = Math.sin(i * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

function columnsFor(width: number): number {
  if (width >= 1024) return 30;
  return width >= 768 ? 15 : 9;
}

/** Colours of the four courses. No two touching seats share one. */
const COURSES = ["--bone", "--mute-d", "--mute", "--hair-d"];

/**
 * A whole field of seats that fills from the front of the hall to the back,
 * once. Drawn on one canvas because it can hold six hundred seats. Without
 * scripts a still pattern of the same seats shows instead.
 */
export function SeatField({ clear }: { clear: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const id = useId();

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const style = getComputedStyle(canvas);
    const colours = COURSES.map((name) => style.getPropertyValue(name));
    const green = style.getPropertyValue("--signal");
    const began = performance.now();
    const still = prefersStill();
    let frame = 0;

    const draw = () => {
      const { width, height, top, left } = canvas.getBoundingClientRect();
      if (!width) return;
      const scale = Math.min(window.devicePixelRatio, 2);
      const columns = columnsFor(width);
      const step = (width + GAP) / columns;
      const size = step - GAP;
      // Whole rows only: a cut row would read as a mistake.
      const rows = Math.floor((height + GAP) / step);
      if (canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) {
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
      }

      // The green seat goes where the words leave the field clear: beside
      // them on a computer, in the space above them on anything narrower.
      const words = document.querySelector(clear)?.getBoundingClientRect();
      const beside = !words || left + width - words.right > step * 4;
      const greenColumn = Math.floor(columns * (beside ? 0.78 : 0.7));
      const greenRow = beside || !words ? Math.floor(rows * 0.45) : Math.floor((words.top - top) / step) - 1;

      const seconds = still ? END : (performance.now() - began) / 1000;
      context.setTransform(scale, 0, 0, scale, 0, 0);
      context.clearRect(0, 0, width, height);
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
          const isGreen = row === greenRow && column === greenColumn;
          const at = isGreen ? SIGNAL_AT : 0.2 + row * 0.11 + scatter(row * columns + column) * 0.5;
          const side = size * arrive((seconds - at) / GROW);
          if (side <= 0) continue;
          context.fillStyle = isGreen ? green : colours[(column % 2) + 2 * (row % 2)];
          context.fillRect(column * step + (size - side) / 2, row * step + (size - side) / 2, side, side);
        }
      }
      // A tall field on a phone may take a little longer than the green seat.
      const end = Math.max(END, 0.2 + rows * 0.11 + 0.5 + GROW);
      if (seconds < end && !still) frame = requestAnimationFrame(draw);
    };

    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      draw();
    });
    observer.observe(canvas);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [clear]);

  return (
    <div className="v2-field-of-seats" aria-hidden="true">
      <canvas ref={ref} />
      <svg focusable="false">
        <pattern id={id} width="96" height="96" patternUnits="userSpaceOnUse">
          <path className="v2-seat-0" d="M0 0h40v40H0z" />
          <path className="v2-seat-1" d="M48 0h40v40H48z" />
          <path className="v2-seat-2" d="M0 48h40v40H0z" />
        </pattern>
        <rect width="100%" height="100%" fill={`url(#${id})`} />
      </svg>
    </div>
  );
}
