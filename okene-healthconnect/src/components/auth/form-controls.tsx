"use client";

import { useState, type ComponentProps, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Database,
  Info,
  Loader2,
  Lock,
  type LucideIcon,
} from "lucide-react";
import { DURATION, EASE_CALM } from "@/components/motion/motion-config";
import { cn } from "@/lib/utils";

type FieldWrapperProps = {
  id: string;
  label: string;
  optionalLabel?: string;
  hint?: string;
  error?: string;
  rightSlot?: ReactNode;
  children: ReactNode;
};

export function FormField({
  id,
  label,
  optionalLabel,
  hint,
  error,
  rightSlot,
  children,
}: FieldWrapperProps) {
  const errorId = error ? `${id}-error` : undefined;
  const hintId = hint ? `${id}-hint` : undefined;
  const prefersReduced = useReducedMotion();

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-semibold text-ink">
          {label}
          {optionalLabel && (
            <span className="ml-1.5 text-xs font-normal text-muted">({optionalLabel})</span>
          )}
        </label>
        {rightSlot}
      </div>
      {children}
      {hint && !error && (
        <p id={hintId} className="text-xs leading-relaxed text-muted">
          {hint}
        </p>
      )}
      <AnimatePresence initial={false}>
        {error && (
          <motion.p
            id={errorId}
            role="alert"
            initial={prefersReduced ? false : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -2 }}
            transition={{ duration: DURATION.fast, ease: EASE_CALM }}
            className="flex items-start gap-1.5 text-xs font-medium text-berry"
          >
            <AlertCircle className="mt-0.5 size-3.5 shrink-0 text-accent" aria-hidden="true" />
            <span className="min-w-0 [overflow-wrap:anywhere]">{error}</span>
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

type IconInputProps = ComponentProps<"input"> & {
  icon?: LucideIcon;
  hasError?: boolean;
};

export function IconInput({ icon: Icon, hasError, className, ...props }: IconInputProps) {
  return (
    <div className="relative">
      {Icon && (
        <Icon
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3.5 size-[1.125rem] -translate-y-1/2 text-muted"
        />
      )}
      <input
        aria-invalid={hasError || undefined}
        className={cn(
          "h-12 w-full rounded-xl border bg-white px-3.5 text-base text-ink transition-colors placeholder:text-muted/75 focus:outline-none focus:ring-3 sm:text-sm",
          Icon && "pl-10",
          hasError
            ? "border-accent focus:border-accent focus:ring-accent/20"
            : "border-line hover:border-accent/40 focus:border-accent focus:ring-accent/15",
          className,
        )}
        {...props}
      />
    </div>
  );
}

type PasswordInputProps = Omit<ComponentProps<"input">, "type"> & {
  hasError?: boolean;
};

export function PasswordInput({ hasError, className, ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <Lock
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3.5 size-[1.125rem] -translate-y-1/2 text-muted"
      />
      <input
        type={visible ? "text" : "password"}
        aria-invalid={hasError || undefined}
        className={cn(
          "h-12 w-full rounded-xl border bg-white pr-16 pl-10 text-base text-ink transition-colors placeholder:text-muted/75 focus:outline-none focus:ring-3 sm:text-sm",
          hasError
            ? "border-accent focus:border-accent focus:ring-accent/20"
            : "border-line hover:border-accent/40 focus:border-accent focus:ring-accent/15",
          className,
        )}
        {...props}
      />
      <button
        type="button"
        aria-pressed={visible}
        aria-label={visible ? "Hide password" : "Show password"}
        onClick={() => setVisible((v) => !v)}
        className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-muted transition-colors hover:bg-soft hover:text-berry focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        {visible ? "Hide" : "Show"}
      </button>
    </div>
  );
}

type SubmitButtonProps = {
  label: string;
  pendingLabel: string;
  pending?: boolean;
  showArrow?: boolean;
  className?: string;
};

export function AuthSubmitButton({
  label,
  pendingLabel,
  pending = false,
  showArrow = true,
  className,
}: SubmitButtonProps) {
  const { pending: formPending } = useFormStatus();
  const isBusy = pending || formPending;

  return (
    <button
      type="submit"
      disabled={isBusy}
      className={cn(
        "inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-6 text-[0.9375rem] font-semibold text-white shadow-soft transition-colors duration-200 hover:bg-berry focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-warm disabled:cursor-not-allowed disabled:opacity-65",
        className,
      )}
    >
      {isBusy ? (
        <>
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          <span className="min-w-0 [overflow-wrap:anywhere]">{pendingLabel}</span>
        </>
      ) : (
        <>
          <span className="min-w-0 [overflow-wrap:anywhere]">{label}</span>
          {showArrow && <ArrowRight className="size-4" aria-hidden="true" />}
        </>
      )}
    </button>
  );
}

type AuthAlertProps = {
  tone: "error" | "success" | "info" | "unconfigured";
  title?: string;
  message: string;
};

export function AuthAlert({ tone, title, message }: AuthAlertProps) {
  const styles = {
    error: {
      box: "border-accent/35 bg-soft text-ink",
      icon: AlertCircle,
      iconClass: "text-berry",
      role: "alert" as const,
    },
    success: {
      box: "border-emerald-200 bg-emerald-50/80 text-emerald-950",
      icon: CheckCircle2,
      iconClass: "text-emerald-600",
      role: "status" as const,
    },
    info: {
      box: "border-line bg-white text-ink",
      icon: Info,
      iconClass: "text-berry",
      role: "status" as const,
    },
    unconfigured: {
      box: "border-amber-200 bg-amber-50/85 text-amber-950",
      icon: Database,
      iconClass: "text-amber-700",
      role: "alert" as const,
    },
  }[tone];

  const Icon = styles.icon;

  return (
    <div role={styles.role} className={cn("flex gap-3 rounded-xl border p-3.5 text-sm", styles.box)}>
      <Icon className={cn("mt-0.5 size-4 shrink-0", styles.iconClass)} aria-hidden="true" />
      <div className="min-w-0 space-y-0.5 [overflow-wrap:anywhere]">
        {title && <p className="font-semibold">{title}</p>}
        <p className="leading-relaxed">{message}</p>
      </div>
    </div>
  );
}

export function SupabaseSetupHint({ configured }: { configured: boolean }) {
  if (configured) return null;

  return (
    <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-line bg-white px-3.5 py-2.5 text-xs leading-relaxed text-muted">
      <Database className="mt-0.5 size-3.5 shrink-0 text-berry" aria-hidden="true" />
      <span className="min-w-0 [overflow-wrap:anywhere]">
        <strong className="font-semibold text-ink">Setup required:</strong> Add{" "}
        <code className="rounded bg-soft px-1 py-0.5 font-mono text-[0.6875rem] text-berry">
          NEXT_PUBLIC_SUPABASE_URL
        </code>{" "}
        and{" "}
        <code className="rounded bg-soft px-1 py-0.5 font-mono text-[0.6875rem] text-berry">
          NEXT_PUBLIC_SUPABASE_ANON_KEY
        </code>{" "}
        in <code className="font-mono text-[0.6875rem]">.env.local</code> to enable live authentication.
      </span>
    </div>
  );
}
