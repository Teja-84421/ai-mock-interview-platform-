import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { forwardRef, useId } from "react";

const base = "w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted/70 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 disabled:bg-canvas aria-[invalid=true]:border-bad";

interface FieldProps { label: string; error?: string; hint?: string; children: (id: string, describedBy: string | undefined) => ReactNode }

export function Field({ label, error, hint, children }: FieldProps) {
  const id = useId();
  const describedBy = error ? `${id}-err` : hint ? `${id}-hint` : undefined;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}</label>
      {children(id, describedBy)}
      {error ? <p id={`${id}-err`} role="alert" className="mt-1.5 text-sm text-bad">{error}</p>
        : hint ? <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

type TextProps = InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: string };
export const TextField = forwardRef<HTMLInputElement, TextProps>(({ label, error, hint, className = "", ...rest }, ref) => (
  <Field label={label} error={error} hint={hint}>
    {(id, d) => <input id={id} ref={ref} aria-invalid={!!error} aria-describedby={d} className={`${base} ${className}`} {...rest} />}
  </Field>
));
TextField.displayName = "TextField";

type AreaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; error?: string; hint?: string };
export const TextArea = forwardRef<HTMLTextAreaElement, AreaProps>(({ label, error, hint, className = "", ...rest }, ref) => (
  <Field label={label} error={error} hint={hint}>
    {(id, d) => <textarea id={id} ref={ref} aria-invalid={!!error} aria-describedby={d} className={`${base} ${className}`} {...rest} />}
  </Field>
));
TextArea.displayName = "TextArea";

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & { label: string; error?: string; hint?: string };
export const SelectField = forwardRef<HTMLSelectElement, SelectProps>(({ label, error, hint, children, className = "", ...rest }, ref) => (
  <Field label={label} error={error} hint={hint}>
    {(id, d) => <select id={id} ref={ref} aria-invalid={!!error} aria-describedby={d} className={`${base} ${className}`} {...rest}>{children}</select>}
  </Field>
));
SelectField.displayName = "SelectField";
