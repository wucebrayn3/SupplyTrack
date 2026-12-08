import { ReactNode, useEffect } from "react";
import { Link } from "react-router-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { RequestStatus, STATUS_LABELS, Supply } from "@/lib/store";

export const inputCls =
  "h-10 w-full rounded-md border-2 border-neutral-300 bg-white px-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900/10 disabled:bg-neutral-100 disabled:text-neutral-500";

export function PageHeader({ title, desc, actions }: { title: string; desc?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900">{title}</h1>
        {desc && <p className="mt-1 text-sm text-neutral-500">{desc}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, action, children, className }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-lg border-2 border-neutral-300 bg-white", className)}>
      {title && (
        <header className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-neutral-200 px-5 py-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-neutral-700">{title}</h2>
          {action}
        </header>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

const btnBase =
  "inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2 disabled:opacity-50";
const variants = {
  primary: "border-2 border-neutral-900 bg-neutral-900 text-white hover:bg-neutral-700",
  outline: "border-2 border-neutral-400 bg-white text-neutral-900 hover:bg-neutral-100",
  ghost: "border-2 border-transparent text-neutral-700 hover:bg-neutral-100",
  danger: "border-2 border-rose-600 bg-white text-rose-700 hover:bg-rose-50",
};
export function Btn({ to, variant = "primary", className, ...rest }: any) {
  const cls = cn(btnBase, variants[variant as keyof typeof variants], className);
  return to ? <Link to={to} className={cls} {...rest} /> : <button className={cls} {...rest} />;
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-neutral-800">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-neutral-500">{hint}</span>}
    </label>
  );
}

export function Table({ head, children, empty }: { head: string[]; children: ReactNode; empty?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b-2 border-neutral-300 bg-neutral-100 text-xs uppercase tracking-wider text-neutral-600">
            {head.map((h) => (
              <th key={h} className="px-4 py-3 font-bold">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-200 [&_td]:px-4 [&_td]:py-3">{children}</tbody>
      </table>
      {empty && <p className="py-10 text-center text-sm text-neutral-500">No records found.</p>}
    </div>
  );
}

export function StatusTag({ s }: { s: Supply }) {
  const out = s.qty === 0;
  const low = s.qty <= s.min;
  return (
    <span
      className={cn(
        "inline-block rounded border-2 px-2 py-0.5 text-xs font-bold uppercase",
        out
          ? "border-rose-600 bg-rose-50 text-rose-700"
          : low
            ? "border-amber-500 bg-amber-50 text-amber-800"
            : "border-emerald-600 bg-emerald-50 text-emerald-800",
      )}
    >
      {out ? "Out of stock" : low ? "Low stock" : "In stock"}
    </span>
  );
}

export function TypeTag({ type }: { type: "RESTOCK" | "CONSUME" }) {
  return (
    <span
      className={cn(
        "inline-block rounded border-2 px-2 py-0.5 text-xs font-bold",
        type === "RESTOCK" ? "border-emerald-600 text-emerald-800" : "border-neutral-900 bg-neutral-900 text-white",
      )}
    >
      {type === "RESTOCK" ? "RESTOCK" : "CONSUME"}
    </span>
  );
}

const requestTones: Record<RequestStatus, string> = {
  pending_supervisor: "border-amber-500 bg-amber-50 text-amber-800",
  approved_supervisor: "border-sky-500 bg-sky-50 text-sky-800",
  pending_supplies: "border-sky-500 bg-sky-50 text-sky-800",
  awaiting_restock: "border-emerald-600 bg-emerald-50 text-emerald-800",
  completed: "border-neutral-400 bg-neutral-100 text-neutral-700",
  declined_supervisor: "border-rose-500 bg-rose-50 text-rose-800",
  declined_supplies: "border-rose-500 bg-rose-50 text-rose-800",
};

export function RequestTag({ status }: { status: RequestStatus }) {
  return (
    <span className={cn("inline-block rounded border-2 px-2 py-0.5 text-xs font-bold", requestTones[status])}>
      {STATUS_LABELS[status]}
    </span>
  );
}

export function Modal({
  title,
  desc,
  onClose,
  children,
  wide,
}: {
  title: string;
  desc?: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 sm:items-center">
      <div className={cn("w-full rounded-lg border-2 border-neutral-900 bg-white shadow-xl", wide ? "max-w-2xl" : "max-w-lg")}>
        <header className="flex items-start justify-between gap-4 border-b-2 border-neutral-200 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-neutral-900">{title}</h2>
            {desc && <p className="mt-0.5 text-sm text-neutral-500">{desc}</p>}
          </div>
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-md border-2 border-neutral-300 p-1.5 hover:bg-neutral-100"
          >
            <X className="h-4 w-4" />
          </button>
        </header>
        <div className="px-5 py-5">{children}</div>
      </div>
    </div>
  );
}

export function FormMessage({ error, success }: { error?: string; success?: string }) {
  if (!error && !success) return null;
  return (
    <p
      role={error ? "alert" : "status"}
      className={cn(
        "rounded-md border-2 px-3 py-2 text-sm font-medium",
        error ? "border-rose-500 bg-rose-50 text-rose-800" : "border-emerald-600 bg-emerald-50 text-emerald-800",
      )}
    >
      {error || success}
    </p>
  );
}

