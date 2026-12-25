import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Loader2 } from "lucide-react";

type Variant = "primary" | "secondary" | "danger" | "ghost" | "light";
interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  loading?: boolean;
  icon?: ReactNode;
  size?: "sm" | "md";
}

const styles: Record<Variant, string> = {
  primary: "bg-brand-600 text-white shadow-sm hover:bg-brand-hover hover:shadow-md disabled:opacity-60",
  light: "bg-white text-[#1f5f66] shadow-sm hover:bg-white/90 disabled:opacity-60",
  secondary: "bg-surface text-ink border border-line hover:bg-canvas disabled:text-muted",
  danger: "bg-danger text-white hover:bg-danger-hover disabled:opacity-60",
  ghost: "text-brand-700 hover:bg-brand-50 disabled:text-muted",
};

export function Button({ variant = "primary", loading, icon, size = "md", children, disabled, className = "", type = "button", ...rest }: Props) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-all active:scale-[0.98] disabled:cursor-not-allowed ${
        size === "sm" ? "px-3 py-1.5 text-sm" : "px-4 py-2.5 text-sm"
      } ${styles[variant]} ${className}`}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
}
