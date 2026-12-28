import { useState, type CSSProperties } from "react";
import { Picture } from "./Picture";
import { SAMPLE_NOTE } from "./samples";

const COLUMNS = 8;
const ROWS = 4;

/** Each order gives the number, from 0, of the seat at a column and row. */
const ORDERS: Array<{ name: string; number: (column: number, row: number) => number }> = [
  { name: "Rows, left to right", number: (c, r) => r * COLUMNS + c },
  { name: "Rows, right to left", number: (c, r) => r * COLUMNS + (COLUMNS - 1 - c) },
  { name: "Snake from the left", number: (c, r) => r * COLUMNS + (r % 2 ? COLUMNS - 1 - c : c) },
  { name: "Snake from the right", number: (c, r) => r * COLUMNS + (r % 2 ? c : COLUMNS - 1 - c) },
  { name: "Column by column", number: (c, r) => c * ROWS + r },
  { name: "Column snake", number: (c, r) => c * ROWS + (c % 2 ? ROWS - 1 - r : r) },
];

/** Six orders and one hall. Choosing an order renumbers the hall, seat by seat. */
export function NumberedHall() {
  const [active, setActive] = useState(0);
  // The numbers only move once the visitor has chosen something.
  const [moved, setMoved] = useState(false);
  const order = ORDERS[active];

  return (
    <div className="v2-numbering">
      <fieldset className="v2-orders">
        <legend className="v2-sr-only">Numbering order</legend>
        {ORDERS.map(({ name }, i) => (
          <label key={name}>
            <input
              type="radio"
              name="order"
              checked={i === active}
              onChange={() => {
                setActive(i);
                setMoved(true);
              }}
            />
            <span>{name}</span>
          </label>
        ))}
      </fieldset>
      <div className="v2-tone-ink">
        <Picture label={`Illustration: a hall of 32 seats numbered in this order: ${order.name}. Seat 1 is marked.`}>
          <p className="v2-label v2-soft">Front of hall</p>
          <div key={active} className="v2-numbers" data-moved={moved || undefined}>
            {Array.from({ length: COLUMNS * ROWS }, (_, i) => {
              const number = order.number(i % COLUMNS, Math.floor(i / COLUMNS)) + 1;
              return (
                <b
                  key={i}
                  className={number === 1 ? "v2-tone-signal" : "v2-tone-bone"}
                  style={{ "--order": number } as CSSProperties}
                >
                  {number}
                </b>
              );
            })}
          </div>
        </Picture>
        <p className="v2-small v2-soft v2-sample-note">{SAMPLE_NOTE}</p>
      </div>
    </div>
  );
}
