import type { ReactNode } from "react";
import { Reveal } from "./Reveal";
import { cx } from "./cx";

interface TileProps {
  title: string;
  text: string;
  order: number;
  wide?: boolean;
  tone?: "mist" | "ink";
  children: ReactNode;
}

/** Heading and one line at the top, a picture at the bottom. */
export function Tile({ title, text, order, wide, tone = "mist", children }: TileProps) {
  return (
    <Reveal order={order} className={cx("v2-tile", `v2-tone-${tone}`, wide && "v2-tile-wide")}>
      <h3 className="v2-subtitle">{title}</h3>
      <p className="v2-soft">{text}</p>
      {children}
    </Reveal>
  );
}
