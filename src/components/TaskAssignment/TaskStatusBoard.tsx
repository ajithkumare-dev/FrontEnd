import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "react-toastify";
import { CheckCircle2, Clock, History, Hourglass, Lock, RotateCcw } from "lucide-react";

import Loader from "../../components/Loader/Loader";
import WorkHistoryModal, { type HistoryEmployee } from "./WorkHistoryModal";
import { Modal, cls } from "./taskUi";
import type { ProjectItem } from "../../api/ProjectApiService";
import { getPrjmodule } from "../../api/ModuleApiService";
import { fetchStaffDetails, type StaffDetailsRow } from "../../api/TransactionApiService";
import {
  bulkUpdateTaskStatus,
  listTaskStatusBoard,
  type BoardStatus,
  type TaskStatusBoardRow,
} from "../../api/TaskAssignApiServices";

// ─── Look & feel ────────────────────────────────────────────────────────────────

// const badgeBase =
//   "inline-flex items-center justify-center gap-1 min-w-[95px] px-3 py-1 rounded-full text-[13px] font-semibold border";
// const badge = {
//   green: `${badgeBase} bg-[#e8f7ee] text-[#166534] border-[#b7e4c7]`,
//   yellow: `${badgeBase} bg-[#fff7d6] text-[#9a6700] border-[#f3d98b]`,
//   blue: `${badgeBase} bg-[#e6f1fe] text-[#1d4ed8] border-[#bfdbfe]`,
//   red: `${badgeBase} bg-[#fdecec] text-[#b42318] border-[#f5b5b0]`,
//   gray: `${badgeBase} bg-gray-100 text-gray-700 border-gray-300`,
// };

const badgeBase = "text-[13px] font-semibold";
const badge = {
  green: `${badgeBase} text-[#166534]`,
  yellow: `${badgeBase} text-[#9a6700]`,
  blue: `${badgeBase} text-[#1d4ed8]`,
  gray: `${badgeBase} text-gray-700`,
  red: `${badgeBase} text-[#b42318]`,
};

const STATUSES: BoardStatus[] = ["P", "I", "C"];
const DEFAULT_STATUS: BoardStatus = "P";
const STATUS_META: Record<BoardStatus, { label: string; card: string; ring: string; badge: string }> = {
  P: { label: "Pending", card: "border-[#f3d98b] bg-[#fff7d6] text-[#9a6700]", ring: "ring-yellow-400", badge: badge.yellow },
  I: { label: "In Progress", card: "border-[#bfdbfe] bg-[#e6f1fe] text-[#1d4ed8]", ring: "ring-blue-400", badge: badge.blue },
  C: { label: "Completed", card: "border-[#b7e4c7] bg-[#e8f7ee] text-[#166534]", ring: "ring-green-500", badge: badge.green },
};

const STATUS_ICON: Record<BoardStatus, React.ReactNode> = {
  P: <Clock size={20} />,
  I: <Hourglass size={20} />,
  C: <CheckCircle2 size={20} />,
};

const VERIFY_META: Record<string, { label: string; cls: string }> = {
  V: { label: "Verified", cls: badge.green },
  P: { label: "Pending", cls: badge.yellow },
  R: { label: "Rejected", cls: badge.red },
  N: { label: "Not submitted", cls: badge.gray },
};

const input =
  "w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-sm text-gray-800 " +
  "focus:outline-none focus:border-[#24a7f8] focus:ring-1 focus:ring-[#24a7f8] disabled:bg-gray-100 disabled:cursor-not-allowed";
const label = "block text-xs font-semibold text-gray-600 mb-1";
const btn =
  "inline-flex items-center justify-center gap-1.5 h-[34px] px-3.5 rounded-md text-sm font-medium whitespace-nowrap transition " +
  "disabled:opacity-50 disabled:cursor-not-allowed";
const th = "px-2.5 py-2 text-center align-middle font-semibold border-b border-[#e3e6ea] bg-[#f5f7f9]";
const td = "px-2.5 py-2 text-center align-middle border-b border-[#e3e6ea]";

// ─── Helpers ────────────────────────────────────────────────────────────────────

interface Filters {
  fromDate: string;
  toDate: string;
  projectId: string;
  moduleId: string;
  taskId: string;
  empId: string;
  allocation: "" | "S" | "A"; // S = self, A = approver
}
const emptyFilters: Filters = { fromDate: "", toDate: "", projectId: "", moduleId: "", taskId: "", empId: "",allocation: "" };

interface ModuleOption {
  MODULE_ID: number;
  MODULE_NAME: string;
}

const TASK_ID_DEBOUNCE_MS = 400;

const rowKey = (r: TaskStatusBoardRow) => `${r.PROJECT_ID}-${r.MODULE_ID}-${r.TASK_ID}-${r.EMP_ID}`;
const fmt = (s?: string) => (s ? s.slice(0, 10).split("-").reverse().join("-") : "");

const isSelf = (r: TaskStatusBoardRow) =>
  (r.TASK_ASSIGNED_BY ?? "").trim().toLowerCase() === (r.EMP_ID ?? "").trim().toLowerCase();
// ─── Component ──────────────────────────────────────────────────────────────────

interface Props {
  instId: number;
  divId: number;
  projects: ProjectItem[];
  statusSlot?: HTMLElement | null;
}

const TaskStatusBoard: React.FC<Props> = ({ instId, divId, projects, statusSlot }) => {
  const staffId = sessionStorage.getItem("StaffId") || "";

  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [taskIdApplied, setTaskIdApplied] = useState("");

  const [modules, setModules] = useState<ModuleOption[]>([]);
  const [staff, setStaff] = useState<StaffDetailsRow[]>([]);

  const [rows, setRows] = useState<TaskStatusBoardRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const requestId = useRef(0);

  // one status card is always selected (Pending by default)
  const [active, setActive] = useState<BoardStatus>(DEFAULT_STATUS);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkStatus, setBulkStatus] = useState<BoardStatus | "">("");
  const [confirmBulk, setConfirmBulk] = useState(false);

  const [view, setView] = useState<{
    projectId: number;
    moduleId: number;
    taskId: number;
    taskTitle: string;
    projectName: string;
    moduleName: string;
    empId: string;
    employees: HistoryEmployee[];
  } | null>(null);

  const dateRangeInvalid = !!filters.fromDate && !!filters.toDate && filters.fromDate > filters.toDate;

  useEffect(() => {
    if (dateRangeInvalid) {
      toast.error("From date cannot be after To date", { toastId: "board-date-range" });
    }
  }, [dateRangeInvalid]);

  const staffName = (id: string) => {
    const s = staff.find((x) => x.Staff_Id === id);
    return s ? `${s.Staff_Name}(${id})` : id;
  };

  const set = (patch: Partial<Filters>) => setFilters((p) => ({ ...p, ...patch }));

  // ─── Loaders ────────────────────────────────────────────────────────────────

  const load = async () => {
    if (!instId) return;
    const id = ++requestId.current;
    setLoading(true);
    try {
      const data = await listTaskStatusBoard({
        INST_ID: instId,
        DIV_ID: divId,
        PROJECT_ID: filters.projectId ? Number(filters.projectId) : null,
        MODULE_ID: filters.moduleId ? Number(filters.moduleId) : null,
        TASK_ID: taskIdApplied ? Number(taskIdApplied) : null,
        EMP_ID: filters.empId || null,
        FROM_DATE: filters.fromDate || null,
        TO_DATE: filters.toDate || null,
      });
      if (id !== requestId.current) return;
      setRows(data);
      setSelected(new Set());
    } catch (e: any) {
      if (id !== requestId.current) return;
      setRows([]);
      toast.error(e.message || "Could not load tasks.");
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (dateRangeInvalid) return;
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    instId, divId,
    filters.fromDate, filters.toDate, filters.projectId, filters.moduleId,
    filters.empId, taskIdApplied,
  ]);

  useEffect(() => {
    if (filters.taskId === taskIdApplied) return;
    const t = setTimeout(
      () => setTaskIdApplied(filters.taskId),
      filters.taskId === "" ? 0 : TASK_ID_DEBOUNCE_MS,
    );
    return () => clearTimeout(t);
  }, [filters.taskId, taskIdApplied]);

  useEffect(() => {
    if (!instId) return;
    fetchStaffDetails({ INST_ID: instId, DIV_ID: divId })
      .then(setStaff)
      .catch(() => setStaff([]));
  }, [instId, divId]);

  useEffect(() => {
    setModules([]);
    if (!filters.projectId) return;
    let cancelled = false;
    getPrjmodule({ INST_ID: instId, DIV_ID: divId, PROJECT_ID: Number(filters.projectId) })
      .then((m) => !cancelled && setModules(m as unknown as ModuleOption[]))
      .catch(() => !cancelled && setModules([]));
    return () => {
      cancelled = true;
    };
  }, [instId, divId, filters.projectId]);

  // ─── Derived data ───────────────────────────────────────────────────────────

  const scoped = useMemo(
    () => rows.filter((r) => !filters.allocation || isSelf(r) === (filters.allocation === "S")),
    [rows, filters.allocation],
  );

  const counts = useMemo(() => {
    const c: Record<BoardStatus, number> = { P: 0, I: 0, C: 0 };
    scoped.forEach((r) => (c[r.WORK_STATUS] = (c[r.WORK_STATUS] ?? 0) + 1));
    return c;
  }, [scoped]);

  // only the rows of the selected status card
  const visible = useMemo(() => scoped.filter((r) => r.WORK_STATUS === active), [scoped, active]);

  useEffect(() => {
    const keys = new Set(visible.map(rowKey));
    setSelected((prev) => {
      const next = new Set([...prev].filter((k) => keys.has(k)));
      return next.size === prev.size ? prev : next;
    });
  }, [visible]);

  const allChecked = visible.length > 0 && visible.every((r) => selected.has(rowKey(r)));

  const toggleAll = () => setSelected(allChecked ? new Set() : new Set(visible.map(rowKey)));

  const toggleOne = (k: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });

  const hasFilters = Object.values(filters).some(Boolean) || active !== DEFAULT_STATUS;

  // ─── Actions ────────────────────────────────────────────────────────────────

  const reset = () => {
    setFilters(emptyFilters);
    setTaskIdApplied("");
    setActive(DEFAULT_STATUS);
  };

  const openView = (r: TaskStatusBoardRow) => {
    const employees: HistoryEmployee[] = rows
      .filter(
        (x) =>
          x.PROJECT_ID === r.PROJECT_ID &&
          x.MODULE_ID === r.MODULE_ID &&
          x.TASK_ID === r.TASK_ID,
      )
      .map((x) => ({ EMP_ID: x.EMP_ID, TASK_STATUS: x.ASSIGN_STATUS }));
    setView({
      projectId: r.PROJECT_ID,
      moduleId: r.MODULE_ID,
      taskId: r.TASK_ID,
      taskTitle: r.TASK_TITLE,
      projectName: r.PROJECT_NAME,
      moduleName: r.MODULE_NAME,
      empId: r.EMP_ID,
      employees,
    });
  };

  const applyBulk = async () => {
    if (selected.size === 0) return;
    if (!bulkStatus) return toast.error("Choose the status to apply");
    if (!staffId) return toast.error("User session not found. Please log in again.");
    setConfirmBulk(true);
  };

  const runBulk = async () => {
    setConfirmBulk(false);
    if (!bulkStatus || selected.size === 0) return;

    setSaving(true);
    try {
      const message = await bulkUpdateTaskStatus({
        INST_ID: instId,
        DIV_ID: divId,
        TASK_STATUS: bulkStatus,
        UPDATED_USER_ID: staffId,
        Items: rows
          .filter((r) => selected.has(rowKey(r)))
          .map((r) => ({
            PROJECT_ID: r.PROJECT_ID,
            MODULE_ID: r.MODULE_ID,
            TASK_ID: r.TASK_ID,
            EMP_ID: r.EMP_ID,
          })),
      });
      toast.success(message);
      setBulkStatus("");
      await load();
    } catch (e: any) {
      toast.error(e.message || "Failed to update status");
    } finally {
      setSaving(false);
    }
  };

  // ─── Status cards ───────────────────────────────────────────────────────────

  const statusCards = (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {STATUSES.map((s) => {
        const m = STATUS_META[s];
        const on = active === s;
        return (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={on}
            aria-pressed={on}
            title={`Show ${m.label.toLowerCase()} tasks only`}
            onClick={() => setActive(s)}
            className={`flex items-center justify-between gap-3 rounded-xl border p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${m.card} ${
              on ? `ring-2 ring-offset-2 ${m.ring}` : "opacity-80 hover:opacity-100"
            }`}
          >
            <div className="min-w-0">
              <div className="text-xs font-semibold uppercase tracking-wide opacity-80">
                {m.label}
              </div>
              <div className="mt-1 text-3xl font-bold leading-none tabular-nums">
                {counts[s]}
              </div>
              <div className="mt-1.5 text-[11px] opacity-75">
                {on ? "Showing" : "Click to view"}
              </div>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/70">
              {STATUS_ICON[s]}
            </span>
          </button>
        );
      })}
    </div>
  );

  // ─── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-4">
      {saving && <Loader />}

      {statusSlot === undefined ? statusCards : statusSlot ? createPortal(statusCards, statusSlot) : null}

      {/* Filters */}
      <div className="rounded-xl border border-[#e3e6ea] bg-white p-3 sm:p-3.5">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-[repeat(6,minmax(0,1fr))_auto] items-end">
          <div>
            <label className={label}>Domain</label>
            <select className={input} value={filters.projectId}
              onChange={(e) => set({ projectId: e.target.value, moduleId: "" })}>
              <option value="">All</option>
              {projects.map((p) => (
                <option key={p.project_id} value={p.project_id}>{p.project_name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={label}>Job</label>
            <select className={input} value={filters.moduleId} disabled={!filters.projectId}
              onChange={(e) => set({ moduleId: e.target.value })}>
              <option value="">{filters.projectId ? "All" : "Select domain first"}</option>
              {modules.map((m) => (
                <option key={m.MODULE_ID} value={m.MODULE_ID}>{m.MODULE_NAME}</option>
              ))}
            </select>
          </div>
          {/* <div>
            <label className={label}>Task ID</label>
            <input type="number" min={1} className={input} placeholder="Any" value={filters.taskId}
              onChange={(e) => set({ taskId: e.target.value })} />
          </div> */}
          <div>
            <label className={label}>Employee</label>
            <select className={input} value={filters.empId} onChange={(e) => set({ empId: e.target.value })}>
              <option value="">All</option>
              {staff.map((s) => (
                <option key={s.Staff_Id} value={s.Staff_Id}>{s.Staff_Name}({s.Staff_Id})</option>
              ))}
            </select>
          </div>
          <div>
            <label className={label}>Assigned from</label>
            <input type="date" className={input} value={filters.fromDate} max={filters.toDate || undefined}
              onChange={(e) => set({ fromDate: e.target.value })} />
          </div>
          <div>
            <label className={label}>Assigned to</label>
            <input type="date" className={input} value={filters.toDate} min={filters.fromDate || undefined}
              onChange={(e) => set({ toDate: e.target.value })} />
          </div>
          <div>
            <label className={label}>Allocation</label>
            <select className={input} value={filters.allocation}
              onChange={(e) => set({ allocation: e.target.value as Filters["allocation"] })}>
              <option value="">All</option>
              <option value="A">Approver assigned</option>
              <option value="S">Self assigned</option>
            </select>
          </div>
          <div className="col-span-2 md:col-span-4 lg:col-span-1">
            <button
              type="button"
              className={`${btn} w-full lg:w-auto border border-gray-400 bg-white text-gray-600 hover:bg-gray-100`}
              onClick={reset}
              disabled={!hasFilters}
            >
              <RotateCcw size={14} /> Reset
            </button>
          </div>
        </div>
      </div>

      {/* Bulk bar */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3 rounded-xl border border-[#e3e6ea] bg-[#f5f7f9] px-3 sm:px-3.5 py-2.5">
        <span className="text-sm text-gray-700">
          <b>{selected.size}</b> selected
          <span className="ml-2 sm:ml-3 text-xs text-gray-500">
            Showing {visible.length} {STATUS_META[active].label.toLowerCase()} of {rows.length}
          </span>
        </span>
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 sm:ml-auto w-full sm:w-auto">
          <label htmlFor="bulk-status" className="text-sm font-semibold text-gray-700">
            Set assignment status to
          </label>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <select id="bulk-status" className={`${input} flex-1 sm:!w-[160px]`} value={bulkStatus} disabled={selected.size === 0}
              onChange={(e) => setBulkStatus(e.target.value as BoardStatus | "")}>
              <option value="">-- Select --</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>{STATUS_META[s].label}</option>
              ))}
            </select>
            <button type="button" className={`${btn} border border-[#24a7f8] bg-[#24a7f8] text-white shrink-0`}
              disabled={selected.size === 0 || !bulkStatus || saving} onClick={applyBulk}>
              Apply
            </button>
          </div>
        </div>
      </div>

      {/* Desktop table */}
      <div className="hidden md:block overflow-x-auto rounded-xl border border-[#e3e6ea] bg-white">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className={th}>
                <input type="checkbox" aria-label="Select all" checked={allChecked}
                  disabled={visible.length === 0} onChange={toggleAll} />
              </th>
              {["S.No", "Domain", "Job", "Task", "Employee", "Assigned", "Task Status", "Hours", "Action"].map(
                (h) => <th key={h} className={th}>{h}</th>,
              )}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={13} className={`${td} opacity-70`}>Loading...</td></tr>
            ) : visible.length === 0 ? (
              <tr>
                <td colSpan={13} className={`${td} opacity-70`}>
                  {`No ${STATUS_META[active].label.toLowerCase()} tasks for these filters.`}
                </td>
              </tr>
            ) : (
              visible.map((r, i) => {
                const k = rowKey(r);
                //const v = r.VERIFY_STATUS ? VERIFY_META[r.VERIFY_STATUS] : null;
                return (
                  <tr key={k} className={selected.has(k) ? "bg-[#f0f8ff]" : "hover:bg-[#fafbfc]"}>
                    <td className={td}>
                      <input type="checkbox" aria-label={`Select task ${r.TASK_ID} for ${r.EMP_ID}`}
                        checked={selected.has(k)} onChange={() => toggleOne(k)} />
                    </td>
                    <td className={td}>{i + 1}</td>
                    <td className={td}>{r.PROJECT_SNAME}</td>
                    <td className={td}>{r.MODULE_SNAME}</td>
                    {/* <td className={td}>{r.TASK_ID}</td> */}
                    <td className={`${td} min-w-[180px] max-w-[280px] break-words`}>{r.TASK_TITLE}</td>
                    <td className={td}>{staffName(r.EMP_ID)}</td>
                    <td className={`${td} whitespace-nowrap`}>{fmt(r.ASSIGNED_DATE)}</td>
                    <td className={td}>
                      <span className={STATUS_META[r.WORK_STATUS]?.badge ?? badge.gray}>
                        {STATUS_META[r.WORK_STATUS]?.label ?? r.WORK_STATUS}
                      </span>
                    </td>
                    <td className={`${td} tabular-nums`}>{Number(r.HOURS_LOGGED).toFixed(2)}</td>
                    {/* <td className={td}>
                      {v ? (
                        <>
                          <span className={v.cls}>{v.label}</span>
                          <div className="mt-0.5 text-[11px] text-gray-500">
                            {r.VERIFIED_COUNT}/{r.ENTRY_COUNT} verified
                            {r.REJECTED_COUNT > 0 && ` · ${r.REJECTED_COUNT} rejected`}
                          </div>
                        </>
                      ) : (
                        <span className="text-xs text-gray-400">No entries</span>
                      )}
                    </td>
                    <td className={td}>
                      <span className={STATUS_META[r.ASSIGN_STATUS]?.badge ?? badge.gray}>
                        {r.ASSIGN_STATUS === "C" && <Lock size={12} />}
                        {STATUS_META[r.ASSIGN_STATUS]?.label ?? r.ASSIGN_STATUS}
                      </span>
                    </td> */}
                    <td className={td}>
                      <button
                        type="button"
                        className={`${btn} !h-[35px] !px-2 !text-xs border border-gray-900 bg-white text-gray-600 hover:bg-gray-100`}
                        title="View work history"
                        aria-label={`View work history of task ${r.TASK_ID} for ${r.EMP_ID}`}
                        onClick={() => openView(r)}
                      >
                        <History size={14} /> View
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <ul className="md:hidden flex flex-col gap-2.5">
        {loading && (
          <li className="rounded-xl border border-[#e3e6ea] bg-white p-5 text-center text-sm opacity-70">
            Loading...
          </li>
        )}
        {!loading && visible.length === 0 && (
          <li className="rounded-xl border border-[#e3e6ea] bg-white p-5 text-center text-sm opacity-70">
            {`No ${STATUS_META[active].label.toLowerCase()} tasks for these filters.`}
          </li>
        )}
        {!loading &&
          visible.map((r) => {
            const k = rowKey(r);
            const v = r.VERIFY_STATUS ? VERIFY_META[r.VERIFY_STATUS] : null;
            const checked = selected.has(k);
            return (
              <li
                key={k}
                className={`rounded-xl border bg-white p-3.5 shadow-sm transition ${
                  checked ? "border-[#24a7f8] bg-[#f0f8ff]" : "border-[#e3e6ea]"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    aria-label={`Select task ${r.TASK_ID} for ${r.EMP_ID}`}
                    checked={checked}
                    onChange={() => toggleOne(k)}
                    className="mt-1 w-4 h-4 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 truncate">
                      {r.PROJECT_NAME} <span className="text-gray-300">/</span> {r.MODULE_NAME}
                    </div>
                    <h3 className="mt-0.5 text-sm font-semibold text-slate-800 break-words">
                      {r.TASK_TITLE}
                    </h3>
                    <div className="mt-0.5 text-[11px] text-gray-500">
                      Task ID {r.TASK_ID}
                    </div>
                  </div>
                </div>

                <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                  <div>
                    <dt className="text-gray-500">Employee</dt>
                    <dd className="font-medium text-slate-700 break-words">
                      {staffName(r.EMP_ID)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Assigned</dt>
                    <dd className="font-medium text-slate-700 whitespace-nowrap">
                      {fmt(r.ASSIGNED_DATE)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Work Status</dt>
                    <dd className="mt-0.5">
                      <span className={STATUS_META[r.WORK_STATUS]?.badge ?? badge.gray}>
                        {STATUS_META[r.WORK_STATUS]?.label ?? r.WORK_STATUS}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Assignment</dt>
                    <dd className="mt-0.5">
                      <span className={STATUS_META[r.ASSIGN_STATUS]?.badge ?? badge.gray}>
                        {r.ASSIGN_STATUS === "C" && <Lock size={12} />}
                        {STATUS_META[r.ASSIGN_STATUS]?.label ?? r.ASSIGN_STATUS}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Hours</dt>
                    <dd className="font-semibold tabular-nums text-slate-800">
                      {Number(r.HOURS_LOGGED).toFixed(2)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Timesheet</dt>
                    <dd className="mt-0.5">
                      {v ? (
                        <>
                          <span className={v.cls}>{v.label}</span>
                          <div className="mt-0.5 text-[11px] text-gray-500">
                            {r.VERIFIED_COUNT}/{r.ENTRY_COUNT} verified
                            {r.REJECTED_COUNT > 0 && ` · ${r.REJECTED_COUNT} rejected`}
                          </div>
                        </>
                      ) : (
                        <span className="text-xs text-gray-400">No entries</span>
                      )}
                    </dd>
                  </div>
                </dl>

                <button
                  type="button"
                  className={`${btn} w-full mt-3 !h-[36px] border border-gray-900 bg-white text-gray-600 hover:bg-gray-100`}
                  onClick={() => openView(r)}
                >
                  <History size={14} /> View work history
                </button>
              </li>
            );
          })}
      </ul>

      {confirmBulk && bulkStatus && (
        <Modal size="sm" elevated title="Update status?" onClose={() => setConfirmBulk(false)}>
          <p className="mb-4 text-sm text-gray-700">
            Set {selected.size} selected task(s) to "{STATUS_META[bulkStatus].label}"?
          </p>
          <div className={cls.modalActions}>
            <button className={cls.btnCancel} onClick={() => setConfirmBulk(false)}>
              Cancel
            </button>
            <button className={cls.btnPrimary} onClick={runBulk}>
              Update status
            </button>
          </div>
        </Modal>
      )}

      {view && (
        <WorkHistoryModal
          instId={instId}
          divId={divId}
          projectId={view.projectId}
          moduleId={view.moduleId}
          taskId={view.taskId}
          taskTitle={view.taskTitle}
          projectName={view.projectName}
          moduleName={view.moduleName}
          employees={view.employees}
          initialEmpId={view.empId}
          empLabel={staffName}
          onClose={() => setView(null)}
        />
      )}
    </div>
  );
};

export default TaskStatusBoard;