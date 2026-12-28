import { useId } from "react";

/** Diagonal lines for a day or a hall that is left out. */
export function Hatch({ size = 7 }: { size?: number }) {
  const id = useId();
  return (
    <svg className="v2-hatch" aria-hidden="true" focusable="false">
      <pattern id={id} width={size} height={size} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <path d={`M.5 0V${size}`} stroke="currentColor" />
      </pattern>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
