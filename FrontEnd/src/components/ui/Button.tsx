import type { ButtonHTMLAttributes } from "react";
import { Link, type LinkProps } from "react-router-dom";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost";

const DASAR =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold " +
  "transition-[background-color,border-color,color,box-shadow,transform] duration-[120ms] ease-out " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg " +
  "disabled:pointer-events-none disabled:opacity-45";

const VARIAN: Record<ButtonVariant, string> = {
  primary: "bg-accent text-bg hover:bg-accent-soft active:scale-[0.99]",
  secondary: "border border-border text-text hover:border-accent/60 hover:bg-surface-2",
  ghost: "text-muted hover:bg-surface-2 hover:text-text",
};

export function buttonClass(variant: ButtonVariant = "primary", extra?: string): string {
  return cn(DASAR, VARIAN[variant], extra);
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant };

export function Button({ variant = "primary", className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={buttonClass(variant, className)} {...props} />;
}

type LinkButtonProps = LinkProps & { variant?: ButtonVariant };

/** Tombol yang berperilaku sebagai tautan — tetap satu gaya dengan Button. */
export function LinkButton({ variant = "primary", className, ...props }: LinkButtonProps) {
  return <Link className={buttonClass(variant, className)} {...props} />;
}
