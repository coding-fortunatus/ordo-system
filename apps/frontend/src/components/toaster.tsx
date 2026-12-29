import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from "@ordo/ui/components/toast";
import { useToast } from "@/lib/use-toast";
import { cn } from "@ordo/ui/lib/utils";

export function Toaster() {
  const { toasts } = useToast();
  return (
    <ToastProvider>
      {toasts.map(({ id, title, description, action, ...props }) => (
        <Toast key={id} {...props}>
          <span
            aria-hidden
            className={cn(
              "animate-seat-in mt-1 size-3 shrink-0 self-start [--anim-delay:120ms]",
              props.variant === "destructive" ? "bg-destructive" : "bg-[color:var(--brand)]",
            )}
          />
          <div className="grid flex-1 gap-1">
            {title && <ToastTitle>{title}</ToastTitle>}
            {description && <ToastDescription>{description}</ToastDescription>}
          </div>
          {action}
          <ToastClose />
        </Toast>
      ))}
      <ToastViewport />
    </ToastProvider>
  );
}
