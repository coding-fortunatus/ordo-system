import { cn } from "cn"

/** Holds a block's place while it loads. A flat band wipes across it. */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("wipe-across relative overflow-hidden bg-muted", className)}
      {...props}
    />
  )
}

export { Skeleton }
