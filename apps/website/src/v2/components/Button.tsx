import type { ButtonHTMLAttributes, ReactNode } from "react";
import { SiteLink, type SiteLinkProps } from "./SiteLink";
import { cx } from "./cx";

/** signal: the one main action. solid: Ink on light, Bone on dark. */
export type ButtonLook = "signal" | "solid" | "outline";

function look(value: ButtonLook, className?: string) {
  return cx("v2-btn", `v2-btn-${value}`, className);
}

type LinkButtonProps = SiteLinkProps & { look?: ButtonLook; children: ReactNode };

/**
 * A link that looks like a button. Signal ones are marked so the header can
 * keep its own button outlined while one is on screen.
 */
export function LinkButton({ look: value = "solid", className, children, ...props }: LinkButtonProps) {
  return (
    <SiteLink {...props} className={look(value, className)} data-signal-action={value === "signal" || undefined}>
      {children}
      <i aria-hidden="true" />
    </SiteLink>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  look?: ButtonLook;
  /** Shows "Sending" and ignores further presses, keeping focus in place. */
  sending?: boolean;
};

export function Button({
  look: value = "solid",
  sending = false,
  className,
  children,
  onClick,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={look(value, className)}
      aria-disabled={sending || undefined}
      data-signal-action={value === "signal" || undefined}
      onClick={(event) => {
        if (sending) event.preventDefault();
        else onClick?.(event);
      }}
    >
      {sending ? "Sending" : children}
      <i aria-hidden="true" />
    </button>
  );
}
