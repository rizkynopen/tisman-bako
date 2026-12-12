import type { ButtonHTMLAttributes } from "react";
import { Link, type LinkProps } from "react-router-dom";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";
export type ButtonShape = "pill" | "kotak";

const DASAR =
  "inline-flex items-center justify-center gap-2 font-semibold whitespace-nowrap " +
  "transition-[background-color,border-color,color,box-shadow] duration-[120ms] ease-out " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg " +
  "disabled:pointer-events-none disabled:opacity-45";

const VARIAN: Record<ButtonVariant, string> = {
  primary:
    "bg-accent text-bg shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] hover:bg-accent-soft",
  secondary: "border border-border bg-transparent text-text hover:border-accent/50 hover:bg-surface-2",
  ghost: "text-muted hover:bg-surface-2 hover:text-text",
  danger: "bg-danger text-bg hover:brightness-105",
};

const UKURAN: Record<ButtonSize, string> = {
  sm: "h-9 px-4 text-[13px]",
  md: "h-11 px-5 text-sm",
  lg: "h-12 px-6 text-[15px]",
};

const BENTUK: Record<ButtonShape, string> = {
  pill: "rounded-full",
  kotak: "rounded-xl",
};

interface GayaTombol {
  variant?: ButtonVariant;
  ukuran?: ButtonSize;
  bentuk?: ButtonShape;
  className?: string;
}

export function buttonClass({ variant = "primary", ukuran = "md", bentuk = "pill", className }: GayaTombol = {}): string {
  return cn(DASAR, VARIAN[variant], UKURAN[ukuran], BENTUK[bentuk], className);
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & GayaTombol;

export function Button({ variant, ukuran, bentuk, className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={buttonClass({ variant, ukuran, bentuk, className })} {...props} />;
}

type LinkButtonProps = LinkProps & GayaTombol;

export function LinkButton({ variant, ukuran, bentuk, className, ...props }: LinkButtonProps) {
  return <Link className={buttonClass({ variant, ukuran, bentuk, className })} {...props} />;
}
