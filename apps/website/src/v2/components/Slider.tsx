import { useId } from "react";

interface SliderProps {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  /** The value in words, always written beside the slider. */
  text: string;
  onChange: (value: number) => void;
}

export function Slider({ label, text, value, onChange, ...range }: SliderProps) {
  const id = useId();
  return (
    <div className="v2-slider">
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{text}</output>
      <input
        {...range}
        id={id}
        type="range"
        value={value}
        aria-valuetext={text}
        onChange={(event) => onChange(event.target.valueAsNumber)}
      />
    </div>
  );
}
