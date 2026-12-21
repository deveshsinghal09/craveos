// Adapted from shadcn/ui's New York button. See THIRD_PARTY_LICENSES.md.
import type { ComponentProps } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
const styles = cva(
  "inline-flex items-center justify-center gap-2 rounded-full font-bold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-default",
  {
    variants: {
      variant: {
        default: "bg-ink text-white px-6 py-3 hover:bg-sea",
        choice:
          "border border-ink/25 px-4 py-2 text-sm hover:border-ink aria-pressed:bg-ink aria-pressed:text-white",
      },
    },
    defaultVariants: { variant: "default" },
  },
);
export function Button({
  asChild = false,
  className,
  variant,
  ...props
}: ComponentProps<"button"> & VariantProps<typeof styles> & { asChild?: boolean }) {
  const Component = asChild ? Slot : "button";
  return (
    <Component
      data-slot="button"
      className={twMerge(clsx(styles({ variant }), className))}
      {...props}
    />
  );
}
