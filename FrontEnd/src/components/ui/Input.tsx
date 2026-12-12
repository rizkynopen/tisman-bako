import { useId, useState, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
  /** Menampilkan tanda * seperti pada prototype */
  wajib?: boolean;
}

const GAYA_INPUT =
  "h-11 w-full rounded-xl border border-border bg-field px-3.5 text-sm text-text " +
  "placeholder:text-muted/50 transition-colors duration-[120ms] outline-none " +
  "focus-visible:border-accent/60 focus-visible:ring-2 focus-visible:ring-accent/40 " +
  "disabled:opacity-60";

export function Input({ label, error, hint, wajib, className, id, ...props }: InputProps) {
  const otomatis = useId();
  const inputId = id ?? otomatis;
  const deskripsiId = `${inputId}-deskripsi`;
  const adaDeskripsi = Boolean(error ?? hint);

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-[13px] font-semibold text-text">
        {label}
        {wajib ? <span className="text-accent"> *</span> : null}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={adaDeskripsi ? deskripsiId : undefined}
        className={cn(GAYA_INPUT, error && "border-danger focus-visible:border-danger", className)}
        {...props}
      />
      {adaDeskripsi ? (
        <p id={deskripsiId} className={cn("text-xs", error ? "text-danger" : "text-muted")}>
          {error ?? hint}
        </p>
      ) : null}
    </div>
  );
}

/** Input password dengan tombol "Lihat"/"Sembunyikan" di dalam field. */
export function InputPassword({
  label,
  error,
  wajib,
  className,
  id,
  ...props
}: Omit<InputProps, "type" | "hint">) {
  const otomatis = useId();
  const inputId = id ?? otomatis;
  const deskripsiId = `${inputId}-deskripsi`;
  const [terlihat, setTerlihat] = useState(false);

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-[13px] font-semibold text-text">
        {label}
        {wajib ? <span className="text-accent"> *</span> : null}
      </label>
      <div className="relative">
        <input
          id={inputId}
          type={terlihat ? "text" : "password"}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? deskripsiId : undefined}
          className={cn(GAYA_INPUT, "pr-16", error && "border-danger", className)}
          {...props}
        />
        <button
          type="button"
          onClick={() => setTerlihat((v) => !v)}
          aria-label={terlihat ? "Sembunyikan password" : "Lihat password"}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-[13px] font-medium text-accent hover:text-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          {terlihat ? "Sembunyikan" : "Lihat"}
        </button>
      </div>
      {error ? (
        <p id={deskripsiId} className="text-xs text-danger">
          {error}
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
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="flex cursor-pointer items-start gap-2.5 text-[13px] text-text">
        <input
          id={inputId}
          type="checkbox"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? deskripsiId : undefined}
          className={cn(
            "mt-0.5 size-4 shrink-0 rounded-sm border border-border bg-field accent-accent",
            "focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
            className,
          )}
          {...props}
        />
        <span>
          {label}
          <span className="text-accent"> *</span>
        </span>
      </label>
      {error ? (
        <p id={deskripsiId} className="text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
