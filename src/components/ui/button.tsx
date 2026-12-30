import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-all disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4",
  {
    variants: {
      variant: {
        default:
          "border-[1.5px] border-[var(--dev-ink)] bg-[var(--primary)] text-[var(--primary-foreground)] shadow-[var(--dev-poster-shadow-sm)] hover:opacity-92",
        outline:
          "border-[1.5px] border-[var(--dev-border-strong)] bg-[var(--dev-surface)] text-[var(--dev-text)] shadow-[var(--dev-poster-shadow-sm)] hover:bg-[var(--dev-surface-2)]",
        ghost:
          "text-[var(--dev-muted)] hover:bg-[var(--dev-surface-2)] hover:text-[var(--dev-text)]",
      },
      size: { default: "py-2.5", sm: "min-h-9 px-3 py-1.5 text-xs", icon: "size-11 p-0" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}
export { Button, buttonVariants };
