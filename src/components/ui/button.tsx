import { cn } from "@/lib/utils";
import { forwardRef, type ButtonHTMLAttributes } from "react";

type Variant = "primary" | "outline" | "ghost" | "danger" | "link";
type Size = "sm" | "md" | "icon";

const variants: Record<Variant, string> = {
  primary: "bg-primary text-primary-foreground hover:bg-neutral-800",
  outline: "border bg-white hover:bg-muted",
  ghost: "hover:bg-muted",
  danger: "bg-danger text-white hover:bg-red-700",
  link: "text-blue-600 hover:underline px-0 h-auto",
};
const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-xs",
  md: "h-9 px-4 text-sm",
  icon: "h-8 w-8 justify-center",
};

export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }>(
  ({ className, variant = "primary", size = "md", type = "button", ...p }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn("inline-flex items-center gap-2 rounded-md font-medium transition-colors disabled:opacity-50", variants[variant], sizes[size], className)}
      {...p}
    />
  ),
);
Button.displayName = "Button";
