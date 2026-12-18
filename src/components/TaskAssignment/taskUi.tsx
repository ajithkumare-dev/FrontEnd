import React, { useEffect, useRef } from "react";
import { X } from "lucide-react";

// Shared look for the task pages (same palette as AssignedTaskEntry / TimeSheet).

// ─── Tailwind class sets ────────────────────────────────────────────────────────

export const btnBase =
  "inline-flex items-center justify-center h-[34px] min-w-[120px] px-3.5 rounded-md text-sm font-medium whitespace-nowrap " +
  "transition-all duration-200 hover:-translate-y-0.5 active:scale-95 " +
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-[#24a7f8] " +
  "disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0";

export const cls = {
  btnPrimary: `${btnBase} bg-[#24a7f8] text-white border border-[#24a7f8]`,
  btnSecondary: `${btnBase} bg-white text-gray-600 border border-gray-900`,
  btnCancel: `${btnBase} bg-[#858a94] text-white border border-gray-500 hover:bg-gray-100 hover:text-gray-500`,
  btnClose: `${btnBase} bg-gray-300 text-gray-900 border-2 border-gray-900 hover:bg-gray-100 hover:text-gray-500`,
  btnDetails: `${btnBase} bg-[#24a7f8] text-white border border-[#24a7f8] hover:bg-white hover:text-[#24a7f8]`,
  btnDanger: `${btnBase} bg-white text-red-500 border border-red-500 hover:bg-red-500 hover:text-white`,
  btnDangerSolid: `${btnBase} bg-red-500 text-white border border-red-500 hover:bg-red-600`,
  btnSm: "!min-w-0 !h-[35px] !px-2 !text-xs",

  label: "block text-sm font-semibold text-gray-700",
  input:
    "w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-sm text-gray-800 " +
    "focus:outline-none focus:border-[#24a7f8] focus:ring-1 focus:ring-[#24a7f8] disabled:bg-gray-100 disabled:cursor-not-allowed",
  textarea:
    "w-full min-h-[56px] resize-y rounded-xl border border-gray-300 px-2.5 py-2 text-sm " +
    "focus:outline-none focus:border-[#24a7f8] focus:ring-1 focus:ring-[#24a7f8]",
  field: "flex flex-col gap-1",
  grid2: "grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3",

  panel: "bg-white rounded-[14px] shadow-[0_10px_25px_rgba(0,0,0,0.08)] overflow-hidden mt-2.5",
  panelHead: "flex flex-wrap gap-3 justify-between items-center px-4 py-3.5 border-b border-[#e3e6ea]",
  panelTitle: "text-[15px] font-semibold text-slate-700",

  th: "px-2.5 py-2 text-center align-middle font-semibold border-b border-[#e3e6ea] bg-[#f5f7f9]",
  td: "px-2.5 py-2 text-center align-middle border-b border-[#e3e6ea]",

  modalActions: "flex flex-wrap items-center justify-end gap-2 flex-col-reverse sm:flex-row [&>button]:max-sm:w-full",

  filterSelect:
    "h-[34px] min-w-[170px] rounded-md border border-gray-300 bg-white px-2.5 text-sm text-gray-800 " +
    "focus:outline-none focus:border-[#24a7f8] focus:ring-1 focus:ring-[#24a7f8]",
};

const badgeBase =
  "inline-flex items-center justify-center min-w-[95px] px-3 py-1.5 rounded-full text-[13px] font-semibold border";
export const badge = {
  green: `${badgeBase} bg-[#e8f7ee] text-[#166534] border-[#b7e4c7]`,
  yellow: `${badgeBase} bg-[#fff7d6] text-[#9a6700] border-[#f3d98b]`,
  blue: `${badgeBase} bg-[#e6f1fe] text-[#1d4ed8] border-[#bfdbfe]`,
  gray: `${badgeBase} bg-gray-100 text-gray-700 border-gray-300`,
};

export const inputCls = (err?: string) =>
  `${cls.input}${err ? " !border-red-500 focus:!border-red-500 focus:!ring-red-500" : ""}`;

// ─── Helpers ────────────────────────────────────────────────────────────────────

// task status is a single letter: P / I / C
const STATUS_LABEL: Record<string, string> = {
  P: "Pending",
  I: "In Progress",
  C: "Completed",
};
export const statusLabel = (code?: string) => STATUS_LABEL[code ?? ""] ?? code ?? "";
export const statusClass = (s?: string) =>
  s === "C" ? badge.green : s === "I" ? badge.blue : s === "P" ? badge.yellow : badge.gray;

// dd-mm-yyyy
export const fmt = (s?: string) => (s ? s.slice(0, 10).split("-").reverse().join("-") : "");
export const hhmm = (s?: string) => (s ? s.slice(0, 5) : "");

// ─── Small shared components ────────────────────────────────────────────────────

export const Progress: React.FC<{ value: number }> = ({ value }) => {
  const v = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  return (
    <div className="flex items-center gap-2 min-w-[90px]">
      <div
        className="h-1.5 flex-1 rounded-full bg-gray-200 overflow-hidden"
        role="progressbar"
        aria-valuenow={v}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="h-full rounded-full bg-[#24a7f8] transition-all" style={{ width: `${v}%` }} />
      </div>
      <span className="text-xs tabular-nums text-gray-600">{v}%</span>
    </div>
  );
};

export const FieldError: React.FC<{ msg?: string }> = ({ msg }) =>
  msg ? (
    <p className="mt-0.5 text-xs text-red-500" role="alert">
      {msg}
    </p>
  ) : null;

// One stat tile used in summary cards
export const SummaryStat: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="rounded-lg border border-[#e3e6ea] bg-white px-3 py-2.5">
    <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{label}</div>
    <div className="mt-1 text-sm font-semibold text-slate-800">{children}</div>
  </div>
);

// Stack of open modals so Esc only closes the top-most one
const modalStack: object[] = [];

const MODAL_WIDTH = {
  sm: "max-w-[420px]",
  md: "max-w-[640px]",
  lg: "max-w-[1000px]",
};

export const Modal: React.FC<{
  title: string;
  subtitle?: React.ReactNode;
  onClose: () => void;
  size?: keyof typeof MODAL_WIDTH;
  elevated?: boolean; // render above other modals
  dismissOnBackdrop?: boolean;
  children: React.ReactNode;
}> = ({ title, subtitle, onClose, size = "md", elevated, dismissOnBackdrop = true, children }) => {
  const ref = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const token = {};
    modalStack.push(token);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && modalStack[modalStack.length - 1] === token) {
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    document.addEventListener("keydown", onKey);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const prevFocus = document.activeElement as HTMLElement | null;
    ref.current?.focus();

    return () => {
      document.removeEventListener("keydown", onKey);
      const i = modalStack.indexOf(token);
      if (i >= 0) modalStack.splice(i, 1);
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus?.();
    };
  }, []);

  return (
    <div
      className={`fixed inset-0 ${elevated ? "z-[9001]" : "z-[9000]"} flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-[3px] p-2 sm:p-4`}
      onClick={dismissOnBackdrop ? onClose : undefined}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`flex w-full ${MODAL_WIDTH[size]} max-h-[92vh] flex-col overflow-hidden bg-white rounded-t-2xl sm:rounded-2xl border border-gray-100 shadow-[0_20px_60px_rgba(0,0,0,0.2)] outline-none`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#e3e6ea] bg-white px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold leading-snug text-slate-800">{title}</h2>
            {subtitle && <div className="mt-0.5 text-sm leading-snug text-gray-500 break-words">{subtitle}</div>}
          </div>
          <button
            type="button"
            className="-mr-1.5 -mt-1 shrink-0 rounded-md p-1.5 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#24a7f8]"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-3 sm:p-5">{children}</div>
      </div>
    </div>
  );
};