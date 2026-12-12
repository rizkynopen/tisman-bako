import { useId, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
}

/** Input §12: tinggi 48 px, label di atas, error di bawah (aria-invalid + aria-describedby). */
export function Input({ label, error, hint, className, id, ...props }: InputProps) {
  const otomatis = useId();
  const inputId = id ?? otomatis;
  const deskripsiId = `${inputId}-deskripsi`;
  const adaDeskripsi = Boolean(error ?? hint);

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={inputId} className="text-sm font-medium text-muted">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={adaDeskripsi ? deskripsiId : undefined}
        className={cn(
          "h-12 w-full rounded-xl border bg-surface px-4 text-base text-text",
          "placeholder:text-muted/60 transition-colors duration-[120ms] outline-none",
          "focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
          "disabled:opacity-60",
          error ? "border-danger" : "border-border hover:border-muted/40",
          className,
        )}
        {...props}
      />
      {adaDeskripsi ? (
        <p id={deskripsiId} className={cn("text-sm", error ? "text-danger" : "text-muted")}>
          {error ?? hint}
        </p>
      ) : null}
    </div>
  );
}

export function Checkbox({
  label,
  error,
  className,
  id,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }) {
  const otomatis = useId();
  const inputId = id ?? otomatis;
  const deskripsiId = `${inputId}-deskripsi`;

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={inputId} className="flex cursor-pointer items-start gap-3 text-sm text-muted">
        <input
          id={inputId}
          type="checkbox"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? deskripsiId : undefined}
          className={cn(
            "mt-0.5 size-5 shrink-0 rounded border-border bg-surface accent-accent",
            "focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
            className,
          )}
          {...props}
        />
        <span>{label}</span>
      </label>
      {error ? (
        <p id={deskripsiId} className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
