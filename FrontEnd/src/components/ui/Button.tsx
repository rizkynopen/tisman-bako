import type { ButtonHTMLAttributes } from "react";
import { Link, type LinkProps } from "react-router-dom";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";
export type ButtonShape = "pill" | "kotak";

const DASAR =
  "inline-flex items-center justify-center gap-2 font-semibold whitespace-nowrap " +
  "transition-[background-color,border-color,color,box-shadow] duration-[120ms] ease-out " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg " +
  "disabled:pointer-events-none disabled:opacity-45";

/** §2.1 Tombol */
const VARIAN: Record<ButtonVariant, string> = {
  primary:
    "bg-accent text-on-accent shadow-[0_6px_18px_rgba(0,0,0,0.2)] hover:bg-accent-soft",
  secondary: "border-[1.5px] border-border bg-surface-2 text-text hover:border-accent/50",
  outline: "border-[1.5px] border-accent bg-transparent text-accent hover:bg-accent/10",
  ghost: "text-muted hover:bg-surface-2 hover:text-text",
  danger: "bg-danger-bg text-danger hover:brightness-110",
};

/** px 26 / py 14 untuk tombol besar, px 15 / py 8 untuk kecil */
const UKURAN: Record<ButtonSize, string> = {
  sm: "h-9 px-[15px] text-[13px]",
  md: "h-10 px-5 text-[13px]",
  lg: "h-12 px-[26px] text-[14px]",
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

export function buttonClass({
  variant = "primary",
  ukuran = "md",
  bentuk = "pill",
  className,
}: GayaTombol = {}): string {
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
