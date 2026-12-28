import { FIGURES, FIGURES_BASIS, type FigureName } from "../content/figures";
import { Reveal } from "./Reveal";
import { cx } from "./cx";

/** Figures from testing. The basis line always comes with them. */
export function Figures({ names, className }: { names: FigureName[]; className?: string }) {
  return (
    <div className={cx("v2-figures", className)}>
      <ul>
        {names.map((name, i) => {
          const figure = FIGURES[name];
          return (
            <li key={name}>
              <Reveal order={i}>
                <strong>{figure.value}</strong>
                <span className="v2-lead">{figure.what}</span>
                <span className="v2-small v2-soft">{figure.note}</span>
              </Reveal>
            </li>
          );
        })}
      </ul>
      <p className="v2-soft">{FIGURES_BASIS}</p>
    </div>
  );
}
