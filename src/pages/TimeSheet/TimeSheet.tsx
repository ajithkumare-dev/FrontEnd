import React, { useEffect, useMemo, useRef, useState } from "react";

import Loader from "../../components/Loader/Loader";
import { toast } from "react-toastify";
import { Plus, Trash2 } from "lucide-react";
import { fetchDomainList, type DomainItem } from "../../api/DomainApiService";
import { getJobByDomain, type JobResponse } from "../../api/JobApiService";
import { getTaskList, type TaskResponse } from "../../api/TaskApiServices";
import {
  type ActTimesheetItem,
  deleteTimesheetRow, fetchTimesheet, saveTimesheet,
} from "../../api/TimeSheetApiService";

// ─── Tailwind class sets (local to this page) ───────────────────────────────────

const btnBase =
  "inline-flex items-center justify-center h-[38px] sm:h-[34px] min-w-[120px] px-3.5 rounded-md text-sm font-medium whitespace-nowrap " +
  "transition-all duration-200 hover:-translate-y-0.5 active:scale-95 " +
  "disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0";

const cls = {
  btnPrimary: `${btnBase} bg-[#24a7f8] text-white border border-[#24a7f8]`,
  btnSecondary: `${btnBase} bg-white text-gray-600 border border-gray-900`,
  btnDanger: `${btnBase} bg-white text-red-500 border border-red-500 hover:bg-red-500 hover:text-white`,

  label: "block text-sm font-semibold text-gray-700",
  input:
    "w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-sm text-gray-800 " +
    "focus:outline-none focus:border-[#24a7f8] focus:ring-1 focus:ring-[#24a7f8] disabled:bg-gray-100 disabled:cursor-not-allowed",

  panel: "bg-white rounded-[14px] shadow-[0_10px_25px_rgba(0,0,0,0.08)] overflow-hidden mt-2.5",
  panelHead:
    "flex flex-wrap gap-3 justify-between items-center px-4 py-3.5 border-b border-[#e3e6ea]",
  panelTitle: "text-[15px] font-semibold text-slate-700",

  th: "px-2.5 py-2 text-center align-middle font-semibold border-b border-[#e3e6ea] bg-[#f5f7f9]",
  td: "px-2.5 py-2 text-center align-middle border-b border-[#e3e6ea]",

  cardField: "flex flex-col gap-1",
  cardLabel: "text-[11px] font-semibold uppercase tracking-wide text-gray-500",
};

const badgeBase = "text-[13px] font-semibold";
const badge = {
  green: `${badgeBase} text-[#166534]`,
  yellow: `${badgeBase} text-[#9a6700]`,
  gray: `${badgeBase} text-gray-700`,
  red: `${badgeBase} text-[#b42318]`,
};

// ─── Helpers ────────────────────────────────────────────────────────────────────

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const verifyText = (s?: string) =>
  s === "V" ? "Verified" : s === "P" ? "Pending" : s === "R" ? "Rejected" : "Not submitted";
const verifyClass = (s?: string) =>
  s === "V" ? badge.green : s === "P" ? badge.yellow : s === "R" ? badge.red : badge.gray;

const toMin = (t?: string) => {
  if (!t) return 0;
  const [h, m] = t.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

// getJobByDomain returns [] on failure
const fetchJobs = (instId: number, divId: number, domainId: number): Promise<JobResponse[]> =>
  getJobByDomain({ INST_ID: instId, DIV_ID: divId, DOMAIN_ID: domainId });

interface TsRow {
  key: string;
  activity_id: number | null;
  timesheet_id: string | null;
  dirty: boolean;
  domain_id: number | null;
  job_id: number | null;
  task_type_id: number | null;
  domain_name: string;
  job_name: string;
  task_type_name: string;
  start_time: string;
  end_time: string;
  total_hours: number;
  activity_description: string;
  verify_status: string;
  manager_remarks: string;
}

const isEditable = (r: { timesheet_id: string | null; verify_status: string }) =>
  !r.timesheet_id && r.verify_status !== "V";

const rowHours = (r: TsRow) =>
  r.activity_id !== null && !isEditable(r)
    ? r.total_hours
    : r.start_time && r.end_time
    ? Math.max(0, (toMin(r.end_time) - toMin(r.start_time)) / 60)
    : 0;

// ─── Row editor (shared by mobile card + desktop table cell) ────────────────────
const taskMapKey = (domainId: number | null, jobId: number | null) =>
  `${domainId}-${jobId}`;

const RowEditor: React.FC<{
  row: TsRow;
  domains: DomainItem[];
  tasksMap: Record<string, TaskResponse[]>;
  jobsMap: Record<number, JobResponse[]>;
  onChange: (patch: Partial<TsRow>) => void;
  onChangeDomain: (domainId: number) => void;
  onChangeJob: (jobId: number) => void;
  disabled?: boolean;
}> = ({ row, domains, tasksMap, jobsMap, onChange, onChangeDomain, onChangeJob, disabled }) => {
  const jobs = row.domain_id ? jobsMap[row.domain_id] || [] : [];
  const tasks = tasksMap[taskMapKey(row.domain_id, row.job_id)] || [];
  return (
    <>
      <div className={cls.cardField}>
        <label className={cls.cardLabel}>Domain</label>
        <select
          className={cls.input}
          value={row.domain_id ?? 0}
          disabled={disabled}
          onChange={(e) => onChangeDomain(Number(e.target.value))}
        >
          <option value={0}>-- Select --</option>
          {domains.map((d) => (
            <option key={d.domain_id} value={d.domain_id}>
              {d.domain_name}
            </option>
          ))}
        </select>
      </div>

      <div className={cls.cardField}>
        <label className={cls.cardLabel}>Job</label>
        <select
          className={cls.input}
          value={row.job_id ?? 0}
          disabled={!row.domain_id || disabled}
          onChange={(e) => onChangeJob(Number(e.target.value))}
        >
          <option value={0}>-- Select --</option>
          {jobs.map((j) => (
            <option key={j.JOB_ID} value={j.JOB_ID}>
              {j.JOB_NAME}
            </option>
          ))}
        </select>
      </div>

      <div className={cls.cardField}>
        <label className={cls.cardLabel}>Task</label>
        <select
          className={cls.input}
          value={row.task_type_id ?? 0}
          disabled={!row.job_id || disabled}
          onChange={(e) => onChange({ task_type_id: Number(e.target.value) || null })}
        >
          <option value={0}>-- Select --</option>
          {tasks.map((t) => (
            <option key={t.TASK_ID} value={t.TASK_ID}>{t.TASK_TITLE}</option>
          ))}
        </select>
      </div>

      <div className={cls.cardField}>
        <label className={cls.cardLabel}>From</label>
        <input
          type="time"
          className={cls.input}
          value={row.start_time}
          disabled={disabled}
          onChange={(e) => onChange({ start_time: e.target.value })}
        />
      </div>

      <div className={cls.cardField}>
        <label className={cls.cardLabel}>To</label>
        <input
          type="time"
          className={cls.input}
          value={row.end_time}
          disabled={disabled}
          onChange={(e) => onChange({ end_time: e.target.value })}
        />
      </div>

      <div className={`${cls.cardField} col-span-2`}>
        <label className={cls.cardLabel}>Work Done</label>
        <input
          type="text"
          className={cls.input}
          maxLength={500}
          placeholder="What did you work on?"
          value={row.activity_description}
          disabled={disabled}
          onChange={(e) => onChange({ activity_description: e.target.value })}
        />
      </div>
    </>
  );
};

// ─── Page ───────────────────────────────────────────────────────────────────────

const TimeSheet: React.FC = () => {
  const instId = Number(sessionStorage.getItem("InstId") || 0);
  const divId = Number(sessionStorage.getItem("DivId") || 0);
  const staffId = sessionStorage.getItem("StaffId") || "";

  const [saving, setSaving] = useState(false);

  const [date, setDate] = useState(todayStr());
  const [rows, setRows] = useState<TsRow[]>([]);
  const [domains, setDomains] = useState<DomainItem[]>([]);
  const [tasksMap, setTasksMap] = useState<Record<string, TaskResponse[]>>({});
  const fetchedTasks = useRef(new Set<string>());
  const [jobsMap, setJobsMap] = useState<Record<number, JobResponse[]>>({});

  const fetchedDomains = useRef(new Set<number>());
  const loadReq = useRef(0);

  // ─── Loaders ──────────────────────────────────────────────────────────────────

  const ensureJobs = async (domainId: number) => {
    if (!domainId || fetchedDomains.current.has(domainId)) return;
    fetchedDomains.current.add(domainId);
    const list = await fetchJobs(instId, divId, domainId);
    if (list.length === 0) fetchedDomains.current.delete(domainId);
    setJobsMap((prev) => ({ ...prev, [domainId]: list }));
  };

  const ensureTasks = async (domainId: number | null, jobId: number | null) => {
    if (!domainId || !jobId) return;
    const key = taskMapKey(domainId, jobId);
    if (fetchedTasks.current.has(key)) return;
    fetchedTasks.current.add(key);
    try {
      const list = await getTaskList({
        INST_ID: instId,
        DIV_ID: divId,
        DOMAIN_ID: domainId,
        JOB_ID: jobId,
      });
      if (list.length === 0) fetchedTasks.current.delete(key);
      setTasksMap((prev) => ({ ...prev, [key]: list }));
    } catch {
      fetchedTasks.current.delete(key);
      toast.error("Could not load tasks.");
    }
  };

  const taskName = (r: TsRow) =>
    tasksMap[taskMapKey(r.domain_id, r.job_id)]?.find((t) => t.TASK_ID === r.task_type_id)
      ?.TASK_TITLE ?? r.task_type_name;

  const loadRows = async (d: string) => {
    const req = ++loadReq.current;
    const data: ActTimesheetItem[] = await fetchTimesheet(instId, divId, staffId, d);

    const domainIds = [
      ...new Set(
        data
          .filter(
            (r) => isEditable({ timesheet_id: r.timesheet_id, verify_status: r.verify_status })
          )
          .map((r) => r.domain_id)
      ),
    ];
    await Promise.all([
      ...domainIds.map(ensureJobs),
      ...data.map((r) => ensureTasks(r.domain_id, r.job_id)),
    ]);
    if (req !== loadReq.current) return;

    setRows(
      data.map((r, i) => ({
        key: r.activity_id !== null ? `s-${r.activity_id}` : `p-${i}`,
        activity_id: r.activity_id,
        timesheet_id: r.timesheet_id || null,
        dirty: false,
        domain_id: r.domain_id || null,
        job_id: r.job_id || null,
        task_type_id: r.task_type_id || null,
        domain_name: r.domain_name,
        job_name: r.job_name,
        task_type_name: r.task_type_name,
        start_time: r.start_time || "",
        end_time: r.end_time || "",
        total_hours: Number(r.total_hours) || 0,
        activity_description: r.activity_description || "",
        verify_status: r.verify_status,
        manager_remarks: r.manager_remarks,
      }))
    );
  };

  useEffect(() => {
    if (!instId || !divId || !staffId) return;
    fetchDomainList({ inst_id: instId, div_id: divId })
      .then(setDomains)
      .catch(() => {
        setDomains([]);
        toast.error("Could not load domains.");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (instId && divId && staffId) loadRows(date);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  // ─── Row actions ──────────────────────────────────────────────────────────────

  const updateRow = (key: string, patch: Partial<TsRow>) =>
    setRows((prev) =>
      prev.map((r) => (r.key === key ? { ...r, ...patch, dirty: true } : r))
    );

  const addRow = () =>
    setRows((prev) => [
      ...prev,
      {
        key: `new-${Date.now()}`,
        activity_id: null,
        timesheet_id: null,
        dirty: false,
        domain_id: null,
        job_id: null,
        task_type_id: null,
        domain_name: "",
        job_name: "",
        task_type_name: "",
        start_time: "",
        end_time: "",
        total_hours: 0,
        activity_description: "",
        verify_status: "N",
        manager_remarks: "",
      },
    ]);

  const changeDomain = (key: string, domainId: number) => {
    updateRow(key, { domain_id: domainId || null, job_id: null, task_type_id: null });
    ensureJobs(domainId);
  };

  const changeJob = (key: string, jobId: number) => {
    const row = rows.find((r) => r.key === key);
    updateRow(key, { job_id: jobId || null, task_type_id: null });
    ensureTasks(row?.domain_id ?? null, jobId);
  };

  const deleteSavedRow = async (r: TsRow) => {
    if (r.activity_id === null) return;
    setSaving(true);
    const res = await deleteTimesheetRow({
      inst_id: instId,
      div_id: divId,
      emp_id: staffId,
      activity_id: r.activity_id,
    });
    setSaving(false);

    if (res.ok) {
      toast.success(res.message || "Row deleted");
      loadRows(date);
    } else {
      toast.error(res.message || "Failed to delete row");
    }
  };

  const removeRow = (r: TsRow) => {
    if (r.activity_id === null) {
      setRows((prev) => prev.filter((x) => x.key !== r.key));
      return;
    }
    confirmToast("Delete this timesheet row?", () => deleteSavedRow(r));
  };

  const confirmToast = (message: string, onConfirm: () => void) => {
    toast(
      ({ closeToast }) => (
        <div>
          <p className="mb-2.5 text-sm font-medium text-gray-800">{message}</p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="h-[30px] rounded-md border border-gray-400 bg-white px-3 text-xs font-medium text-gray-600 hover:bg-gray-100"
              onClick={() => closeToast?.()}
            >
              Cancel
            </button>
            <button
              type="button"
              className="h-[30px] rounded-md border border-red-500 bg-red-500 px-3 text-xs font-medium text-white hover:bg-red-600"
              onClick={() => {
                closeToast?.();
                onConfirm();
              }}
            >
              Delete
            </button>
          </div>
        </div>
      ),
      {
        toastId: "confirm-delete-row",
        position: "top-center",
        autoClose: false,
        closeOnClick: false,
        draggable: false,
        closeButton: false,
      }
    );
  };

  const totalHours = useMemo(
    () => rows.reduce((s, r) => s + rowHours(r), 0),
    [rows]
  );

  // ─── Submit ───────────────────────────────────────────────────────────────────

  const toSave = rows.filter(
    (r) => r.activity_id === null || (r.dirty && isEditable(r))
  );

  const submitTimesheet = async () => {
    if (toSave.length === 0) return toast.info("Nothing new to submit");

    for (const r of toSave.filter(isEditable)) {
      if (!r.domain_id || !r.job_id)
        return toast.error("Select domain and job for every row");
      if (!r.task_type_id)
        return toast.error("Select a task for every row");
      if (!r.start_time || !r.end_time)
        return toast.error("Enter from and to time for every row");
      if (r.end_time <= r.start_time)
        return toast.error("To time must be after from time");
      if (!r.activity_description.trim())
        return toast.error("Enter a description for every row");
    }

    setSaving(true);
    const res = await saveTimesheet({
      inst_id: instId,
      div_id: divId,
      emp_id: staffId,
      activity_date: date,
      user_id: staffId,
      rows: toSave.map((r) => ({
        activity_id: r.activity_id,
        timesheet_id: r.timesheet_id,
        domain_id: r.domain_id ?? 0,
        job_id: r.job_id ?? 0,
        task_type_id: r.task_type_id ?? 0,
        start_time: r.start_time,
        end_time: r.end_time,
        activity_description: r.activity_description.trim(),
      })),
    });
    setSaving(false);

    if (res.ok) {
      toast.success(res.message || "Timesheet saved");
      loadRows(date);
    } else {
      toast.error(res.message || "Failed to save timesheet");
    }
  };

  // ─── Render ───────────────────────────────────────────────────────────────────

  return (
    <>
      {saving && <Loader />}
      <div className="px-3 sm:px-5 pb-5">
        <div className={cls.panel}>
          <div className={cls.panelHead}>
            <div className={cls.panelTitle}>My Timesheet</div>
          </div>

          <div className="p-3 sm:p-4">
            {/* ── Toolbar: stack on mobile, inline on tablet+ ── */}
            <div className="mb-3.5 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <label htmlFor="ts-date" className={`${cls.label} shrink-0`}>
                  Date
                </label>
                <input
                  id="ts-date"
                  type="date"
                  className={`${cls.input} w-full sm:!w-[170px]`}
                  max={todayStr()}
                  value={date}
                  onChange={(e) => e.target.value && setDate(e.target.value)}
                />
              </div>

              <div className="flex items-center justify-between gap-3 sm:ml-auto">
                <button
                  type="button"
                  className={`${cls.btnPrimary} w-full sm:w-auto`}
                  onClick={addRow}
                  disabled={saving}
                >
                  <Plus size={14} className="mr-[5px]" />
                  Add Entry
                </button>
                <span className="text-sm text-gray-600 whitespace-nowrap sm:ml-4">
                  Total: <b className="text-slate-800">{totalHours.toFixed(2)} h</b>
                </span>
              </div>
            </div>

            <div className="mb-2 hidden sm:block text-xs text-gray-500">
              Work you logged against your tasks on this date is listed here and cannot be edited.
              You can remove a row, add other work, then submit.
            </div>

            {/* ── Desktop / tablet table ── */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr>
                    {["S.No", "Domain", "Job", "Task", "From", "To", "Hours", "Work Done", "Status", "Action"].map(
                      (h) => (
                        <th key={h} className={cls.th}>
                          {h}
                        </th>
                      )
                    )}
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={10} className={`${cls.td} !text-center opacity-70`}>
                        No work found for this date. Add a row to log your work.
                      </td>
                    </tr>
                  )}
                  {rows.map((r, i) => {
                    const editable = isEditable(r);
                    const canDelete = r.verify_status !== "V";
                    return (
                      <tr key={r.key}>
                        <td className={cls.td}>{i + 1}</td>

                        <td className={cls.td}>
                          {editable ? (
                            <select
                              className={cls.input}
                              value={r.domain_id ?? 0}
                              onChange={(e) => changeDomain(r.key, Number(e.target.value))}
                            >
                              <option value={0}>-- Select --</option>
                              {domains.map((d) => (
                                <option key={d.domain_id} value={d.domain_id}>
                                  {d.domain_name}
                                </option>
                              ))}
                            </select>
                          ) : (
                            r.domain_name
                          )}
                        </td>

                        <td className={cls.td}>
                          {editable ? (
                            <select
                              className={cls.input}
                              value={r.job_id ?? 0}
                              disabled={!r.domain_id}
                              onChange={(e) => changeJob(r.key, Number(e.target.value))}
                            >
                              <option value={0}>-- Select --</option>
                              {(r.domain_id ? jobsMap[r.domain_id] || [] : []).map((j) => (
                                <option key={j.JOB_ID} value={j.JOB_ID}>
                                  {j.JOB_NAME}
                                </option>
                              ))}
                            </select>
                          ) : (
                            r.job_name
                          )}
                        </td>

                        <td className={cls.td}>
                          {editable ? (
                            <select
                              className={cls.input}
                              value={r.task_type_id ?? 0}
                              disabled={!r.job_id}
                              onChange={(e) =>
                                updateRow(r.key, { task_type_id: Number(e.target.value) || null })
                              }
                            >
                              <option value={0}>-- Select --</option>
                              {(tasksMap[taskMapKey(r.domain_id, r.job_id)] || []).map((t) => (
                                <option key={t.TASK_ID} value={t.TASK_ID}>
                                  {t.TASK_TITLE}
                                </option>
                              ))}
                            </select>
                          ) : (
                            taskName(r)
                          )}
                        </td>

                        <td className={`${cls.td} w-[120px]`}>
                          {editable ? (
                            <input
                              type="time"
                              className={cls.input}
                              value={r.start_time}
                              onChange={(e) => updateRow(r.key, { start_time: e.target.value })}
                            />
                          ) : (
                            r.start_time
                          )}
                        </td>

                        <td className={`${cls.td} w-[120px]`}>
                          {editable ? (
                            <input
                              type="time"
                              className={cls.input}
                              value={r.end_time}
                              onChange={(e) => updateRow(r.key, { end_time: e.target.value })}
                            />
                          ) : (
                            r.end_time
                          )}
                        </td>

                        <td className={cls.td}>{rowHours(r).toFixed(2)}</td>

                        <td className={`${cls.td} min-w-[240px]`}>
                          {editable ? (
                            <input
                              type="text"
                              className={cls.input}
                              maxLength={500}
                              placeholder="What did you work on?"
                              value={r.activity_description}
                              onChange={(e) =>
                                updateRow(r.key, { activity_description: e.target.value })
                              }
                            />
                          ) : (
                            r.activity_description
                          )}
                        </td>

                        <td className={cls.td}>
                          <span className={verifyClass(r.verify_status)} title={r.manager_remarks || ""}>
                            {verifyText(r.verify_status)}
                          </span>
                          {r.verify_status === "R" && r.manager_remarks && (
                            <div className="mt-0.5 text-xs opacity-75">{r.manager_remarks}</div>
                          )}
                        </td>

                        <td className={cls.td}>
                          {canDelete && (
                            <button
                              className={`${cls.btnSecondary} !min-w-0 !px-2.5`}
                              title={r.activity_id === null ? "Remove row" : "Delete row"}
                              disabled={saving}
                              onClick={() => removeRow(r)}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* ── Mobile card list ── */}
            <ul className="md:hidden flex flex-col gap-2.5">
              {rows.length === 0 && (
                <li className="rounded-xl border border-[#e3e6ea] p-5 text-center text-sm opacity-70">
                  No work found for this date. Add a row to log your work.
                </li>
              )}
              {rows.map((r, i) => {
                const editable = isEditable(r);
                const canDelete = r.verify_status !== "V";
                return (
                  <li
                    key={r.key}
                    className="rounded-xl border border-[#e3e6ea] bg-white p-3.5 shadow-sm"
                  >
                    {/* Header: row number + status + delete */}
                    <div className="flex items-start justify-between gap-2 mb-2.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                        Row {i + 1}
                        <span className="mx-1 text-gray-300">·</span>
                        <span className="text-slate-700">{rowHours(r).toFixed(2)} h</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={verifyClass(r.verify_status)} title={r.manager_remarks || ""}>
                          {verifyText(r.verify_status)}
                        </span>
                        {canDelete && (
                          <button
                            className={`${cls.btnDanger} !min-w-0 !h-[30px] !px-2`}
                            title={r.activity_id === null ? "Remove row" : "Delete row"}
                            disabled={saving}
                            onClick={() => removeRow(r)}
                            aria-label="Delete row"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Fields */}
                    {editable ? (
                      <div className="grid grid-cols-2 gap-2.5">
                        <RowEditor
                          row={r}
                          domains={domains}
                          tasksMap={tasksMap}
                          jobsMap={jobsMap}
                          onChange={(patch) => updateRow(r.key, patch)}
                          onChangeDomain={(did) => changeDomain(r.key, did)}
                          onChangeJob={(jid) => changeJob(r.key, jid)}
                          disabled={saving}
                        />
                      </div>
                    ) : (
                      <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                        <div className="col-span-2">
                          <dt className="text-gray-500">Domain</dt>
                          <dd className="font-medium text-slate-700 break-words">{r.domain_name}</dd>
                        </div>
                        <div className="col-span-2">
                          <dt className="text-gray-500">Job</dt>
                          <dd className="font-medium text-slate-700 break-words">{r.job_name}</dd>
                        </div>
                        <div className="col-span-2">
                          <dt className="text-gray-500">Task</dt>
                          <dd className="font-medium text-slate-700 break-words">{taskName(r)}</dd>
                        </div>
                        <div>
                          <dt className="text-gray-500">From</dt>
                          <dd className="font-medium text-slate-700">{r.start_time}</dd>
                        </div>
                        <div>
                          <dt className="text-gray-500">To</dt>
                          <dd className="font-medium text-slate-700">{r.end_time}</dd>
                        </div>
                        <div className="col-span-2">
                          <dt className="text-gray-500">Work Done</dt>
                          <dd className="font-medium text-slate-700 break-words">{r.activity_description}</dd>
                        </div>
                      </dl>
                    )}

                    {r.verify_status === "R" && r.manager_remarks && (
                      <div className="mt-2 rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-red-700">
                        <b>Manager:</b> {r.manager_remarks}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>

            {/* ── Submit ── */}
            <div className="mt-3.5 flex justify-end">
              <button
                className={`${cls.btnPrimary} w-full sm:w-auto`}
                onClick={submitTimesheet}
                disabled={saving || toSave.length === 0}
              >
                {saving ? "Saving..." : "Submit Timesheet"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default TimeSheet;