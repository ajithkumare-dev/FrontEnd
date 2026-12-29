import React, { useEffect, useMemo, useRef, useState } from "react";

import Loader from "../../components/Loader/Loader";
import { toast } from "react-toastify";
import { History, Clock, Pencil, Trash2, AlertTriangle, X, Search } from "lucide-react";
import {
  TASK_STATUS_OPTIONS, LOCKED_TASK_STATUS, taskStatusLabel,
  type ActMyTask, type ActTaskEntry, type TaskStatus,
  addActTaskEntry, deleteActTaskEntry, fetchActMyTasks, fetchActTaskEntries,
  updateActTaskEntry, updateActTaskStatus,
} from "../../api/AssignedTaskEntryApiServices";

// ─── Tailwind class sets (local to this page) ───────────────────────────────────

const btnBase =
  "inline-flex items-center justify-center h-[34px] min-w-[120px] px-3.5 rounded-md text-sm font-medium whitespace-nowrap " +
  "transition-all duration-200 hover:-translate-y-0.5 active:scale-95 " +
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-[#24a7f8] " +
  "disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0";

const cls = {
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
  panelHead:
    "flex flex-wrap gap-3 justify-between items-center px-4 py-3.5 border-b border-[#e3e6ea]",
  panelTitle: "text-[15px] font-semibold text-slate-700",

  th: "px-2.5 py-2 text-center align-middle font-semibold border-b border-[#e3e6ea] bg-[#f5f7f9]",
  td: "px-2.5 py-2 text-center align-middle border-b border-[#e3e6ea]",

  modalActions:
    "flex flex-wrap items-center justify-end gap-2 flex-col-reverse sm:flex-row [&>button]:max-sm:w-full",

  // task-status dropdown in the history summary
  statusSelect:
    "h-[36px] sm:h-[32px] min-w-[170px] rounded-full border border-[#bfdbfe] bg-white px-3 text-[13px] font-semibold text-slate-700 " +
    "focus:outline-none focus:border-[#24a7f8] focus:ring-1 focus:ring-[#24a7f8] " +
    "disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed",
};

// const badgeBase =
//   "inline-flex items-center justify-center min-w-[95px] px-3 py-1.5 rounded-full text-[13px] font-semibold border";
// const badge = {
//   green: `${badgeBase} bg-[#e8f7ee] text-[#166534] border-[#b7e4c7]`,
//   yellow: `${badgeBase} bg-[#fff7d6] text-[#9a6700] border-[#f3d98b]`,
//   blue: `${badgeBase} bg-[#e6f1fe] text-[#1d4ed8] border-[#bfdbfe]`,
//   gray: `${badgeBase} bg-gray-100 text-gray-700 border-gray-300`,
// };

const badgeBase = "text-[13px] font-semibold";
const badge = {
  green: `${badgeBase} text-[#166534]`,
  yellow: `${badgeBase} text-[#9a6700]`,
  gray: `${badgeBase} text-gray-700`,
  blue: `${badgeBase} text-[#1d4ed8]`,
};

const inputCls = (err?: string) =>
  `${cls.input}${err ? " !border-red-500 focus:!border-red-500 focus:!ring-red-500" : ""}`;

// ─── Helpers ────────────────────────────────────────────────────────────────────

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const fmt = (s?: string) => (s ? s.slice(0, 10).split("-").reverse().join("-") : "");
const hhmm = (s?: string) => (s ? s.slice(0, 5) : "");

const toMin = (t?: string) => {
  if (!t) return 0;
  const [h, m] = t.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};
const fmtDur = (m: number) => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;

const statusClass = (s?: string) => (s === "C" ? badge.green : s === "I" ? badge.blue : badge.yellow);

const taskKey = (t: ActMyTask) => `${t.project_id}-${t.module_id}-${t.task_id}`;
const keyOf = (t: ActMyTask) => ({ project_id: t.project_id, module_id: t.module_id, task_id: t.task_id });

const isLocked = (t: ActMyTask) => t.lock_status === LOCKED_TASK_STATUS;

// ─── Small shared components ────────────────────────────────────────────────────

const Progress: React.FC<{ value: number }> = ({ value }) => {
  const v = Math.max(0, Math.min(100, Number(value) || 0));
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

const FieldError: React.FC<{ id?: string; msg?: string }> = ({ id, msg }) =>
  msg ? (
    <p id={id} className="mt-0.5 text-xs text-red-500" role="alert">
      {msg}
    </p>
  ) : null;

const EmptyState: React.FC<{ title: string; hint?: string; action?: React.ReactNode }> = ({
  title,
  hint,
  action,
}) => (
  <div className="flex flex-col items-center justify-center gap-1 px-4 py-10 text-center">
    <div className="text-sm font-semibold text-slate-700">{title}</div>
    {hint && <div className="text-xs text-gray-500">{hint}</div>}
    {action && <div className="mt-2">{action}</div>}
  </div>
);

const SummaryStat: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="rounded-lg border border-[#e3e6ea] bg-white px-3 py-2.5">
    <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{label}</div>
    <div className="mt-1 text-sm font-semibold text-slate-800">{children}</div>
  </div>
);

// ─── Responsive Modal ───────────────────────────────────────────────────────────

const modalStack: object[] = [];

const Modal: React.FC<{
  title: string;
  onClose: () => void;
  wide?: boolean;
  small?: boolean;
  elevated?: boolean;
  dismissOnBackdrop?: boolean;
  children: React.ReactNode;
}> = ({ title, onClose, wide, small, elevated, dismissOnBackdrop = true, children }) => {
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

  const width = small ? "max-w-[420px]" : wide ? "max-w-[1200px]" : "max-w-[560px]";

  return (
    <div
      className={`fixed inset-0 ${
        elevated ? "z-[9001]" : "z-[9000]"
      } flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-[3px] p-0 sm:p-4`}
      onClick={dismissOnBackdrop ? onClose : undefined}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`flex w-full ${width} max-h-[95vh] sm:max-h-[92vh] flex-col overflow-hidden bg-white rounded-t-2xl sm:rounded-2xl border border-gray-100 shadow-[0_20px_60px_rgba(0,0,0,0.2)] outline-none`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#e3e6ea] bg-white px-4 py-3.5 sm:px-5 sm:py-4">
          <h2 className="min-w-0 text-base sm:text-lg font-semibold leading-snug text-slate-800">{title}</h2>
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

// entries can only be made for today, so the form has no status / percentage
const emptyForm = (t?: ActMyTask) => ({
  project_id: t?.project_id ?? 0,
  module_id: t?.module_id ?? 0,
  task_id: t?.task_id ?? 0,
  activity_date: todayStr(),
  start_time: "",
  end_time: "",
  description: "",
  remarks: "",
});

type LogForm = ReturnType<typeof emptyForm>;

type ConfirmState = {
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void | Promise<void>;
} | null;

// ─── Page ───────────────────────────────────────────────────────────────────────

const AssignedTaskEntry: React.FC = () => {
  const instId = Number(sessionStorage.getItem("InstId"));
  const divId = Number(sessionStorage.getItem("DivId"));
  const staffId = sessionStorage.getItem("StaffId") || "";
  const sessionMissing = !instId || !divId || !staffId;

  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [myTasks, setMyTasks] = useState<ActMyTask[]>([]);

  const [logOpen, setLogOpen] = useState(false);
  const [editEntry, setEditEntry] = useState<ActTaskEntry | null>(null);
  const [logForm, setLogForm] = useState<LogForm>(emptyForm());
  const [submitted, setSubmitted] = useState(false);
  const baseForm = useRef(JSON.stringify(emptyForm()));

  const [historyTask, setHistoryTask] = useState<ActMyTask | null>(null);
  const [entries, setEntries] = useState<ActTaskEntry[]>([]);
  const [entriesLoading, setEntriesLoading] = useState(false);

  const [confirm, setConfirm] = useState<ConfirmState>(null);

  const historyLocked = !!historyTask && isLocked(historyTask);

  const canModifyEntry = (e: ActTaskEntry) =>
    !!historyTask && !historyLocked && (e.activity_date || "").slice(0, 10) === todayStr();

  const setField = (patch: Partial<LogForm>) => setLogForm((p) => ({ ...p, ...patch }));

  // ─── Domain → Job → Task options (only the user's open tasks) ─────────────────

  const openTasks = myTasks.filter((t) => !isLocked(t));
  const domainOptions = [...new Map(openTasks.map((t) => [t.project_id, t.project_name]))];
  const domainTasks = openTasks.filter((t) => t.project_id === logForm.project_id);
  const jobOptions = [...new Map(domainTasks.map((t) => [t.module_id, t.module_name]))];
  const taskOptions = domainTasks.filter((t) => t.module_id === logForm.module_id);
  const selectedTask = taskOptions.find((t) => t.task_id === logForm.task_id);

  // ─── Loaders ──────────────────────────────────────────────────────────────────

  const loadMyTasks = async () => {
    try {
      const list = await fetchActMyTasks(instId, divId, staffId);
      setMyTasks(list);
      return list;
    } catch {
      toast.error("Could not load your tasks. Please try again.");
      return [] as ActMyTask[];
    } finally {
      setLoaded(true);
    }
  };

  const loadEntries = async (task: ActMyTask) => {
    setEntriesLoading(true);
    try {
      setEntries(
        await fetchActTaskEntries(instId, divId, staffId, task.project_id, task.module_id, task.task_id)
      );
    } catch {
      setEntries([]);
      toast.error("Could not load work view.");
    } finally {
      setEntriesLoading(false);
    }
  };

  const refreshHistory = async (task: ActMyTask) => {
    const list = await loadMyTasks();
    const fresh = list.find((t) => taskKey(t) === taskKey(task)) ?? task;
    setHistoryTask(fresh);
    await loadEntries(fresh);
  };

  useEffect(() => {
    if (sessionMissing) return;
    loadMyTasks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ─── Validation ───────────────────────────────────────────────────────────────

  const dur = toMin(logForm.end_time) - toMin(logForm.start_time);

  const errors = useMemo(() => {
    const f = logForm;
    const e: Record<string, string> = {};
    if (f.activity_date !== todayStr()) e.activity_date = "Entries can be made only for today";
    if (!f.project_id) e.project_id = "Select a domain";
    if (!f.module_id) e.module_id = "Select a job";
    if (!f.task_id) e.task_id = "Select a task";
    if (!f.start_time) e.start_time = "Enter a start time";
    if (!f.end_time) e.end_time = "Enter an end time";
    else if (f.start_time && f.end_time <= f.start_time)
      e.end_time = "End time must be after start time";
    if (!f.description.trim()) e.description = "Describe what you worked on";
    return e;
  }, [logForm]);

  const err = (k: string) => (submitted ? errors[k] : undefined);

  // entries are loaded only for the task open in Work View
  const overlap = useMemo(() => {
    if (!logOpen || !historyTask || !selectedTask || taskKey(historyTask) !== taskKey(selectedTask))
      return null;
    if (!logForm.start_time || !logForm.end_time || dur <= 0) return null;
    return (
      entries.find(
        (e) =>
          e.entry_id !== editEntry?.entry_id &&
          (e.activity_date || "").slice(0, 10) === logForm.activity_date &&
          toMin(e.start_time) < toMin(logForm.end_time) &&
          toMin(logForm.start_time) < toMin(e.end_time)
      ) ?? null
    );
  }, [entries, logOpen, selectedTask, historyTask, editEntry, logForm.activity_date, logForm.start_time, logForm.end_time, dur]);

  // ─── Log work / update ────────────────────────────────────────────────────────

  const openLog = (t: ActMyTask) => {
    if (isLocked(t)) return;
    const base = emptyForm(t);
    if (historyTask && taskKey(historyTask) === taskKey(t)) {
      const last = entries
        .filter((e) => (e.activity_date || "").slice(0, 10) === base.activity_date && e.end_time)
        .map((e) => hhmm(e.end_time))
        .sort()
        .pop();
      if (last) base.start_time = last;
    }
    baseForm.current = JSON.stringify(base);
    setEditEntry(null);
    setLogForm(base);
    setSubmitted(false);
    setLogOpen(true);
  };

  const openEdit = (e: ActTaskEntry) => {
    if (!historyTask || !canModifyEntry(e)) return;
    const form: LogForm = {
      ...emptyForm(historyTask),
      start_time: hhmm(e.start_time),
      end_time: hhmm(e.end_time),
      description: e.entry_task_description || "",
      remarks: e.remarks || "",
    };
    baseForm.current = JSON.stringify(form);
    setEditEntry(e);
    setLogForm(form);
    setSubmitted(false);
    setLogOpen(true);
  };

  const closeLog = () => {
    setLogOpen(false);
    setEditEntry(null);
    setSubmitted(false);
  };

  const requestCloseLog = () => {
    if (saving) return;
    if (JSON.stringify(logForm) !== baseForm.current) {
      setConfirm({
        title: "Discard changes?",
        message: "You have unsaved changes in this entry. If you close now, they will be lost.",
        confirmLabel: "Discard",
        danger: true,
        onConfirm: closeLog,
      });
    } else {
      closeLog();
    }
  };

  const submitLog = async () => {
    if (!logOpen) return;
    setSubmitted(true);
    if (Object.keys(errors).length) return toast.error("Please fix the highlighted fields");
    if (!selectedTask) return toast.error("Select a task");

    const f = logForm;
    const payload = {
      inst_id: instId,
      div_id: divId,
      emp_id: staffId,
      ...keyOf(selectedTask),
      task_type_id: selectedTask.task_id, // task id is saved as the task type id
      entry_task_description: f.description.trim(),
      start_time: f.start_time,
      end_time: f.end_time,
      remarks: f.remarks.trim(),
      activity_date: f.activity_date,
      user_id: staffId,
    };

    setSaving(true);
    try {
      const res = editEntry
        ? await updateActTaskEntry({ ...payload, entry_id: editEntry.entry_id })
        : await addActTaskEntry(payload);

      if (res.ok) {
        toast.success(res.message || (editEntry ? "Work entry updated" : "Work entry saved"));
        closeLog();
        if (historyTask) await refreshHistory(historyTask);
        else await loadMyTasks();
      } else {
        toast.error(res.message || "Failed to save entry");
      }
    } catch {
      toast.error("Failed to save entry. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  // ─── History ──────────────────────────────────────────────────────────────────

  const openHistory = async (t: ActMyTask) => {
    setHistoryTask(t);
    setEntries([]);
    await loadEntries(t);
  };

  const askDelete = (e: ActTaskEntry) => {
    if (!historyTask || !canModifyEntry(e)) return;
    setConfirm({
      title: "Delete work entry?",
      message: `This will permanently delete the entry for ${fmt(e.activity_date)} (${hhmm(
        e.start_time
      )} – ${hhmm(e.end_time)}).`,
      confirmLabel: "Delete entry",
      danger: true,
      onConfirm: () => removeEntry(e),
    });
  };

  const removeEntry = async (e: ActTaskEntry) => {
    if (!historyTask) return;
    setSaving(true);
    try {
      const res = await deleteActTaskEntry({
        inst_id: instId,
        div_id: divId,
        emp_id: staffId,
        ...keyOf(historyTask),
        entry_id: e.entry_id,
      });
      if (res.ok) {
        toast.success(res.message || "Work entry deleted");
        await refreshHistory(historyTask);
      } else {
        toast.error(res.message || "Failed to delete entry");
      }
    } catch {
      toast.error("Failed to delete entry. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const changeTaskStatus = async (next: TaskStatus) => {
    if (!historyTask || next === historyTask.task_status) return;
    setSaving(true);
    try {
      const res = await updateActTaskStatus({
        inst_id: instId,
        div_id: divId,
        emp_id: staffId,
        ...keyOf(historyTask),
        task_status: next,
        user_id: staffId,
      });
      if (res.ok) {
        toast.success(res.message || "Task status updated");
        await refreshHistory(historyTask);
      } else {
        toast.error(res.message || "Failed to update status");
      }
    } catch {
      toast.error("Failed to update status. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  // ─── Derived ──────────────────────────────────────────────────────────────────

  const shownMy = useMemo(() => {
    const s = search.trim().toLowerCase();
    return myTasks.filter((row) => !s || Object.values(row).join(" ").toLowerCase().includes(s));
  }, [myTasks, search]);

  const totalHours = useMemo(
    () => shownMy.reduce((s, r) => s + (Number(r.hours_logged) || 0), 0),
    [shownMy]
  );

  const historyHours = useMemo(
    () => entries.reduce((s, e) => s + (Number(e.total_hours) || 0), 0),
    [entries]
  );

  const entryActions = (r: ActTaskEntry) =>
    canModifyEntry(r) ? (
      <div className="flex justify-center gap-1.5 whitespace-nowrap">
        <button
          className={`${cls.btnPrimary} ${cls.btnSm}`}
          disabled={saving}
          onClick={() => openEdit(r)}
          aria-label="Update entry"
        >
          <Pencil size={14} className="mr-[5px]" />
          Edit
        </button>
        <button
          className={`${cls.btnDanger} ${cls.btnSm}`}
          disabled={saving}
          onClick={() => askDelete(r)}
          aria-label="Delete entry"
        >
          <Trash2 size={14} className="mr-[5px]" />
          Delete
        </button>
      </div>
    ) : (
      <span className="opacity-60">-</span>
    );

  // ─── Render ───────────────────────────────────────────────────────────────────

  const hasSearch = !!search.trim();

  const statusDisabled = historyLocked || entriesLoading || entries.length === 0 || saving;
  const statusTitle = historyLocked
    ? "Task is completed"
    : entries.length === 0
    ? "New entry before changing the status"
    : "Change task status";

  return (
    <>
      {saving && <Loader />}
      <div className="px-3 sm:px-5 pb-5">
        {sessionMissing && (
          <div
            className="mt-2.5 flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800"
            role="alert"
          >
            <AlertTriangle size={16} className="shrink-0" />
            <span>Your session details are missing. Please sign in again to see your tasks.</span>
          </div>
        )}

        <div className={cls.panel}>
          <div className={cls.panelHead}>
            <div className={cls.panelTitle}>My Tasks</div>
          </div>

          <div className="p-3 sm:p-4">
            {/* Toolbar: stack on mobile, inline on tablet+ */}
            <div className="mb-3.5 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <Search size={16} className="text-gray-400 shrink-0 sm:hidden" />
                <input
                  id="mt-search"
                  className={`${cls.input} !w-full sm:!w-[220px]`}
                  type="search"
                  placeholder="Search my tasks"
                  aria-label="Search my tasks"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="flex items-center justify-between gap-3 sm:ml-auto">
                <span className="text-sm text-gray-600">
                  Total: <b className="text-slate-800">{totalHours.toFixed(2)} h</b>
                </span>
              </div>
            </div>

            <div className="mb-2 hidden sm:block text-xs text-gray-500">
              Tasks assigned to you are listed here. Use New Entry to add today's hours, or View earlier
              entries and change the task status.
            </div>

            {/* Desktop / tablet table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr>
                    {["S.No", "Domain", "Job", "Task", "Assigned By", "Assigned", "Status", "Progress", "Hours", "Action"].map(
                      (h, i) => (
                        <th key={i} className={cls.th}>
                          {h}
                        </th>
                      )
                    )}
                  </tr>
                </thead>
                <tbody>
                  {loaded && shownMy.length === 0 && (
                    <tr>
                      <td colSpan={10} className={`${cls.td} !text-center`}>
                        {hasSearch ? (
                          <div className="flex flex-col items-center gap-2 py-2">
                            <span className="opacity-70">No tasks match your search.</span>
                            <button
                              className={`${cls.btnDetails} ${cls.btnSm}`}
                              onClick={() => setSearch("")}
                            >
                              Clear search
                            </button>
                          </div>
                        ) : (
                          <span className="opacity-70">
                            No tasks assigned to you. New assignments will show up here.
                          </span>
                        )}
                      </td>
                    </tr>
                  )}
                  {shownMy.map((r, i) => {
                    const done = isLocked(r);
                    return (
                      <tr key={taskKey(r)}>
                        <td className={cls.td}>{i + 1}</td>
                        <td className={cls.td}>{r.project_sname}</td>
                        <td className={cls.td}>{r.module_sname}</td>
                        <td className={`${cls.td} min-w-[180px] !text-center`}>{r.task_title}</td>
                        <td className={cls.td}>{r.task_assigned_by}</td>
                        <td className={`${cls.td} whitespace-nowrap`}>{fmt(r.assigned_date)}</td>
                        <td className={cls.td}>
                          <span className={statusClass(r.task_status)}>
                            {taskStatusLabel(r.task_status)}
                          </span>
                        </td>
                        <td className={cls.td}>
                          <Progress value={r.completion_pct ?? 0} />
                        </td>
                        <td className={cls.td}>{Number(r.hours_logged || 0).toFixed(2)}</td>
                        <td className={cls.td}>
                          <div className="flex justify-center gap-1">
                            <button
                              className={`${cls.btnPrimary} ${cls.btnSm}`}
                              disabled={done}
                              title={done ? "Task is completed" : "New entry"}
                              aria-label="New entry"
                              onClick={() => openLog(r)}
                            >
                              <Clock size={14} className="xl:mr-[5px]" />
                              <span className="hidden xl:inline">New Entry</span>
                            </button>
                            <button
                              className={`${cls.btnSecondary} ${cls.btnSm}`}
                              title="View"
                              aria-label="View"
                              onClick={() => openHistory(r)}
                            >
                              <History size={14} className="xl:mr-[5px]" />
                              <span className="hidden xl:inline">View</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile card list */}
            <ul className="md:hidden flex flex-col gap-2.5">
              {loaded && shownMy.length === 0 && (
                <li className="rounded-xl border border-[#e3e6ea] p-5 text-center">
                  {hasSearch ? (
                    <div className="flex flex-col items-center gap-2">
                      <span className="text-sm opacity-70">No tasks match your search.</span>
                      <button
                        className={`${cls.btnDetails} ${cls.btnSm}`}
                        onClick={() => setSearch("")}
                      >
                        Clear search
                      </button>
                    </div>
                  ) : (
                    <span className="text-sm opacity-70">
                      No tasks assigned to you. New assignments will show up here.
                    </span>
                  )}
                </li>
              )}
              {shownMy.map((r) => {
                const done = isLocked(r);
                return (
                  <li
                    key={taskKey(r)}
                    className="rounded-xl border border-[#e3e6ea] bg-white p-3.5 shadow-sm"
                  >
                    {/* Top: title + status */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 truncate">
                          {r.project_sname} <span className="text-gray-400">/</span> {r.module_sname}
                        </div>
                        <h3 className="mt-0.5 text-sm font-semibold text-slate-800 break-words">
                          {r.task_title}
                        </h3>
                      </div>
                      <span className={statusClass(r.task_status)}>
                        {taskStatusLabel(r.task_status)}
                      </span>
                    </div>

                    {/* Meta rows */}
                    <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                      <div>
                        <dt className="text-gray-500">Assigned By</dt>
                        <dd className="font-medium text-slate-700 truncate">{r.task_assigned_by}</dd>
                      </div>
                      <div>
                        <dt className="text-gray-500">Assigned</dt>
                        <dd className="font-medium text-slate-700 whitespace-nowrap">
                          {fmt(r.assigned_date)}
                        </dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="text-gray-500 mb-1">Progress</dt>
                        <dd>
                          <Progress value={r.completion_pct ?? 0} />
                        </dd>
                      </div>
                      <div>
                        <dt className="text-gray-500">Hours Logged</dt>
                        <dd className="font-semibold tabular-nums text-slate-800">
                          {Number(r.hours_logged || 0).toFixed(2)} h
                        </dd>
                      </div>
                    </dl>

                    {/* Actions */}
                    <div className="mt-3 flex gap-2 pt-2.5 border-t border-[#e3e6ea]">
                      <button
                        className={`${cls.btnPrimary} ${cls.btnSm} flex-1`}
                        disabled={done}
                        onClick={() => openLog(r)}
                      >
                        <Clock size={14} className="mr-[5px]" />
                        New Entry
                      </button>
                      <button
                        className={`${cls.btnSecondary} ${cls.btnSm} flex-1`}
                        onClick={() => openHistory(r)}
                      >
                        <History size={14} className="mr-[5px]" />
                        View
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>

      {/* ───── History modal ───── */}
      {historyTask && (
        <Modal wide title="Work View" onClose={() => !saving && setHistoryTask(null)}>
          <div className="mb-4 rounded-xl border border-[#e3e6ea] bg-[#f5f7f9] p-3 sm:p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1 text-sm text-slate-800">
                <div className="flex flex-wrap gap-x-6 gap-y-1">
                  <div>
                    <span className="text-gray-500">Domain : </span>
                    <b>{historyTask.project_name}</b>
                  </div>
                  <div>
                    <span className="text-gray-500">Job : </span>
                    <b>{historyTask.module_name}</b>
                  </div>
                </div>
                <div className="break-words">
                  <span className="text-gray-500">Task : </span>
                  <b>{historyTask.task_title}</b>
                </div>
              </div>

              {historyLocked ? (
                <span className={statusClass(historyTask.task_status)} title={statusTitle}>
                  {taskStatusLabel(historyTask.task_status)}
                </span>
              ) : (
                <div className="flex flex-col items-stretch sm:items-end gap-1 w-full sm:w-auto">
                  <label htmlFor="task-status" className="sr-only">
                    Task status
                  </label>
                  <select
                    id="task-status"
                    className={cls.statusSelect + " w-full sm:w-auto"}
                    value={historyTask.task_status || "P"}
                    disabled={statusDisabled}
                    title={statusTitle}
                    onChange={(e) => changeTaskStatus(e.target.value as TaskStatus)}
                  >
                    {TASK_STATUS_OPTIONS.map((s) => (
                      <option
                        key={s.code}
                        value={s.code}
                        disabled={s.code === "P" && (historyTask.task_status || "P") !== "P"}
                      >
                        {s.label}
                      </option>
                    ))}
                  </select>
                  {!entriesLoading && entries.length === 0 && (
                    <span className="text-[11px] text-gray-500">
                      New entry to change the status
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <SummaryStat label="Total Hours">
                <span className="inline-flex items-center gap-1.5">
                  <Clock size={14} className="text-[#24a7f8]" />
                  {(entriesLoading ? Number(historyTask.hours_logged || 0) : historyHours).toFixed(2)} h
                </span>
              </SummaryStat>
              <SummaryStat label="Entries">
                {entriesLoading ? "–" : entries.length}
              </SummaryStat>
              <SummaryStat label="Progress">
                <Progress value={historyTask.completion_pct ?? 0} />
              </SummaryStat>
              <SummaryStat label="Assigned">{fmt(historyTask.assigned_date) || "–"}</SummaryStat>
            </div>
          </div>

          {entriesLoading ? (
            <div className="py-10 text-center text-sm text-gray-500" role="status">
              Loading work view…
            </div>
          ) : entries.length === 0 ? (
            <EmptyState
              title="No work logged yet for this task"
              hint={historyLocked ? undefined : "Log your first entry to start tracking time."}
              action={
                !historyLocked && (
                  <button
                    className={`${cls.btnPrimary} ${cls.btnSm}`}
                    onClick={() => openLog(historyTask)}
                  >
                    <Clock size={14} className="mr-[5px]" />
                    New Entry
                  </button>
                )
              }
            />
          ) : (
            <>
              {/* Table on tablet / desktop */}
              <div className="hidden sm:block overflow-x-auto rounded-lg border border-[#e3e6ea]">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr>
                      {["S.No", "Date", "From", "To", "Hours", "Work Done", "Action"].map((h, i) => (
                        <th key={i} className={cls.th}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map((r, i) => (
                      <tr key={r.entry_id} className="hover:bg-[#fafbfc]">
                        <td className={cls.td}>{i + 1}</td>
                        <td className={`${cls.td} whitespace-nowrap`}>{fmt(r.activity_date)}</td>
                        <td className={cls.td}>{hhmm(r.start_time)}</td>
                        <td className={cls.td}>{hhmm(r.end_time)}</td>
                        <td className={`${cls.td} tabular-nums`}>
                          {Number(r.total_hours).toFixed(2)}
                        </td>
                        <td
                          className={`${cls.td} min-w-[140px] max-w-[260px] break-words !text-center`}
                        >
                          {r.entry_task_description}
                        </td>
                        <td className={`${cls.td} whitespace-nowrap`}>{entryActions(r)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#f5f7f9]">
                      <td
                        colSpan={4}
                        className="px-2.5 py-2 text-right text-sm font-semibold text-slate-700"
                      >
                        Total Hours
                      </td>
                      <td className="px-2.5 py-2 text-center text-sm font-bold tabular-nums text-slate-800">
                        {historyHours.toFixed(2)}
                      </td>
                      <td colSpan={2} />
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Stacked cards on mobile */}
              <ul className="sm:hidden flex flex-col gap-2">
                {entries.map((r) => (
                  <li key={r.entry_id} className="rounded-xl border border-[#e3e6ea] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-sm font-semibold text-slate-700">
                        {fmt(r.activity_date)}
                      </div>
                      <div className="text-xs font-semibold tabular-nums text-slate-700">
                        {Number(r.total_hours).toFixed(2)} h
                      </div>
                    </div>
                    <div className="mt-1 text-xs text-gray-500">
                      {hhmm(r.start_time)} – {hhmm(r.end_time)}
                    </div>
                    <p className="mt-2 text-sm text-gray-800 break-words">
                      {r.entry_task_description}
                    </p>
                    {canModifyEntry(r) && <div className="mt-2">{entryActions(r)}</div>}
                  </li>
                ))}
              </ul>
            </>
          )}

          <div className="mt-3 text-xs text-gray-500">
            {historyLocked
              ? "This task is completed. Entries and status can no longer be changed."
              : "Only today's entries can be updated or deleted. Earlier entries are read-only."}
          </div>
          <div className={`${cls.modalActions} mt-4 border-t border-[#e3e6ea] pt-3`}>
            <button
              className={cls.btnClose}
              onClick={() => setHistoryTask(null)}
              disabled={saving}
            >
              Close
            </button>
            {!historyLocked && (
              <button
                className={cls.btnPrimary}
                onClick={() => openLog(historyTask)}
                disabled={saving}
              >
                <Clock size={14} className="mr-[5px]" />
                New Entry
              </button>
            )}
          </div>
        </Modal>
      )}

      {/* ───── Log work / update modal ───── */}
      {logOpen && (
        <Modal
          title={editEntry ? "Update Work Entry" : "New Entry"}
          dismissOnBackdrop={false}
          onClose={requestCloseLog}
        >
          <div className={cls.grid2}>
            <div className={cls.field}>
              <label htmlFor="te-domain" className={cls.label}>
                Domain *
              </label>
              <select
                id="te-domain" 
                className={inputCls(err("project_id"))}
                aria-invalid={!!err("project_id")}
                value={logForm.project_id}
                disabled
                onChange={(e) =>
                  setField({ project_id: Number(e.target.value), module_id: 0, task_id: 0 })
                }
              >
                <option value={0}>Select Domain</option>
                {domainOptions.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
              <FieldError msg={err("project_id")} />
            </div>
            <div className={cls.field}>
              <label htmlFor="te-job" className={cls.label}>
                Job *
              </label>
              <select
                id="te-job"
                className={inputCls(err("module_id"))}
                aria-invalid={!!err("module_id")}
                value={logForm.module_id}
                disabled
                onChange={(e) => setField({ module_id: Number(e.target.value), task_id: 0 })}
              >
                <option value={0}>
                  {logForm.project_id ? "Select Job" : "Select a domain first"}
                </option>
                {jobOptions.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
              <FieldError msg={err("module_id")} />
            </div>
          </div>

          <div className={`${cls.field} mb-3`}>
            <label htmlFor="te-task" className={cls.label}>
              Task *
            </label>
            <select
              id="te-task"
              className={inputCls(err("task_id"))}
              aria-invalid={!!err("task_id")}
              value={logForm.task_id}
              disabled
              onChange={(e) => setField({ task_id: Number(e.target.value) })}
            >
              <option value={0}>{logForm.module_id ? "Select Task" : "Select a job first"}</option>
              {taskOptions.map((t) => (
                <option key={t.task_id} value={t.task_id}>
                  {t.task_title}
                </option>
              ))}
            </select>
            <FieldError msg={err("task_id")} />
          </div>

          <div className={cls.grid2}>
            <div className={`${cls.field} col-span-full`}>
              <label htmlFor="te-date" className={cls.label}>
                Date *
              </label>
              <input
                id="te-date"
                type="date"
                className={inputCls(err("activity_date"))}
                min={todayStr()}
                max={todayStr()}
                readOnly
                disabled
                aria-invalid={!!err("activity_date")}
                value={logForm.activity_date}
                onChange={() => undefined}
              />
              <FieldError msg={err("activity_date")} />
            </div>
            <div className={cls.field}>
              <label htmlFor="te-from" className={cls.label}>
                From *
              </label>
              <input
                id="te-from"
                type="time"
                className={inputCls(err("start_time"))}
                aria-invalid={!!err("start_time")}
                value={logForm.start_time}
                onChange={(e) => setField({ start_time: e.target.value })}
              />
              <FieldError msg={err("start_time")} />
            </div>
            <div className={cls.field}>
              <label htmlFor="te-to" className={cls.label}>
                To *
              </label>
              <input
                id="te-to"
                type="time"
                className={inputCls(err("end_time"))}
                aria-invalid={!!err("end_time")}
                value={logForm.end_time}
                onChange={(e) => setField({ end_time: e.target.value })}
              />
              <FieldError msg={err("end_time")} />
            </div>

            {logForm.start_time && logForm.end_time && (
              <div
                className={`col-span-full text-xs ${
                  dur <= 0 ? "text-red-500" : "text-gray-500"
                }`}
                aria-live="polite"
              >
                {dur > 0 ? `Duration: ${fmtDur(dur)}` : "End time must be after start time"}
              </div>
            )}
            {overlap && (
              <div className="col-span-full flex items-start gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
                <AlertTriangle size={14} className="mt-px shrink-0" />
                This overlaps another entry on this task ({hhmm(overlap.start_time)} –{" "}
                {hhmm(overlap.end_time)}). Please adjust the time.
              </div>
            )}
          </div>

          <div className={`${cls.field} mb-3`}>
            <label htmlFor="te-desc" className={cls.label}>
              What did you work on? *
            </label>
            <textarea
              id="te-desc"
              className={`${cls.textarea}${err("description") ? " !border-red-500" : ""}`}
              rows={3}
              maxLength={1000}
              aria-invalid={!!err("description")}
              value={logForm.description}
              onChange={(e) => setField({ description: e.target.value })}
            />
            <div className="flex items-start justify-between gap-2">
              <FieldError msg={err("description")} />
              <span className="ml-auto text-xs tabular-nums text-gray-400">
                {logForm.description.length}/1000
              </span>
            </div>
          </div>
          <div className={`${cls.field} mb-3`}>
            <label htmlFor="te-remarks" className={cls.label}>
              Remarks
            </label>
            <input
              id="te-remarks"
              type="text"
              className={cls.input}
              maxLength={500}
              value={logForm.remarks}
              onChange={(e) => setField({ remarks: e.target.value })}
            />
          </div>

          <div className={cls.modalActions}>
            <button className={cls.btnCancel} onClick={requestCloseLog} disabled={saving}>
              Cancel
            </button>
            <button className={cls.btnPrimary} onClick={submitLog} disabled={saving}>
              {saving ? "Saving..." : editEntry ? "Update Entry" : "Save Entry"}
            </button>
          </div>
        </Modal>
      )}

      {/* ───── Confirm modal ───── */}
      {confirm && (
        <Modal small elevated title={confirm.title} onClose={() => setConfirm(null)}>
          <p className="mb-4 text-sm text-gray-700">{confirm.message}</p>
          <div className={cls.modalActions}>
            <button className={cls.btnCancel} onClick={() => setConfirm(null)}>
              Keep editing
            </button>
            <button
              className={confirm.danger ? cls.btnDangerSolid : cls.btnPrimary}
              onClick={() => {
                const run = confirm.onConfirm;
                setConfirm(null);
                run();
              }}
            >
              {confirm.confirmLabel}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
};

export default AssignedTaskEntry;