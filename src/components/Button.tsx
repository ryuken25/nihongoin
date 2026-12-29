import type { ButtonHTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/cn";

type ButtonVariant = "primary" | "secondary" | "ghost";
type ButtonSize = "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "press border-action bg-action text-action-contrast",
  secondary:
    "press-light border-line bg-surface text-ink hover:border-action",
  ghost:
    "border-transparent bg-transparent text-action hover:bg-soft active:bg-soft",
};

const sizeClasses: Record<ButtonSize, string> = {
  md: "min-h-11 px-4 text-base font-bold",
  lg: "min-h-13 px-5 font-display text-lg font-extrabold",
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex min-w-11 items-center justify-center gap-2 rounded-lg border-2 px-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action disabled:cursor-not-allowed disabled:opacity-50",
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
