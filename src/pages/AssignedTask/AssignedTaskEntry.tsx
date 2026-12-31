import React, { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { History, Pencil, Trash2, X } from "lucide-react";
import Loader from "../../components/Loader/Loader";
import {
  TASK_STATUS_OPTIONS, LOCKED_TASK_STATUS, taskStatusLabel,
  type ActMyTask, type ActTaskEntry, type TaskStatus,
  addActTaskEntry, deleteActTaskEntry, fetchActMyTasks, fetchActTaskEntries,
  updateActTaskEntry, updateActTaskStatus,
} from "../../api/AssignedTaskEntryApiServices";

// ─── Helpers ─────────────────────────────────────────────────────────────────

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const day = (s?: string) => (s || "").slice(0, 10);
const fmt = (s?: string) => day(s).split("-").reverse().join("-");
const hhmm = (s?: string) => (s || "").slice(0, 5);
const taskKey = (t: ActMyTask) => `${t.domain_id}-${t.job_id}-${t.task_id}`;
const keyOf = (t: ActMyTask) => ({ domain_id: t.domain_id, job_id: t.job_id, task_id: t.task_id });
const isLocked = (t: ActMyTask) => t.lock_status === LOCKED_TASK_STATUS;

type Draft = { start_time: string; end_time: string; description: string };
const blank: Draft = { start_time: "", end_time: "", description: "" };
const isFilled = (d?: Draft) => !!d && !!(d.start_time || d.end_time || d.description.trim());

const validate = (d: Draft) =>
  !d.start_time || !d.end_time ? "Enter from and to time"
  : d.end_time <= d.start_time ? "To time must be after from time"
  : !d.description.trim() ? "Enter a description"
  : "";

const overlaps = (list: ActTaskEntry[], d: Draft, skipId?: ActTaskEntry["entry_id"]) =>
  list.some(
    (e) =>
      e.entry_id !== skipId && day(e.activity_date) === todayStr() &&
      hhmm(e.start_time) < d.end_time && d.start_time < hhmm(e.end_time)
  );

// ─── Styles ──────────────────────────────────────────────────────────────────

const input =
  "w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-sm text-gray-800 " +
  "focus:outline-none focus:border-[#24a7f8] focus:ring-1 focus:ring-[#24a7f8] disabled:bg-gray-100";
const btn =
  "inline-flex items-center justify-center gap-1 h-[34px] px-3 rounded-md border text-sm font-medium whitespace-nowrap " +
  "disabled:opacity-50 disabled:cursor-not-allowed";
const primary = `${btn} bg-[#24a7f8] border-[#24a7f8] text-white`;
const plain = `${btn} bg-white border-gray-400 text-gray-700`;
const danger = `${btn} bg-white border-red-500 text-red-500`;
// one layout for both screens: stacked card on mobile, table-like row on large screens
const grid =
  "grid grid-cols-2 gap-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)_115px_115px_minmax(0,2fr)_160px] lg:items-center";
const mobileLabel = "block text-xs text-gray-500 lg:hidden";

const cell = "px-2.5 py-2 text-center align-middle border-b border-[#e3e6ea]";

const Stat: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="rounded-lg border border-[#e3e6ea] bg-white px-3 py-2.5">
    <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{label}</div>
    <div className="mt-1 text-sm font-semibold text-slate-800">{children}</div>
  </div>
);

// ─── Page ────────────────────────────────────────────────────────────────────

const AssignedTaskEntry: React.FC = () => {
  const instId = Number(sessionStorage.getItem("InstId"));
  const divId = Number(sessionStorage.getItem("DivId"));
  const staffId = sessionStorage.getItem("StaffId") || "";
  const ids = { inst_id: instId, div_id: divId, emp_id: staffId };

  const [tasks, setTasks] = useState<ActMyTask[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [search, setSearch] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  const [viewTask, setViewTask] = useState<ActMyTask | null>(null);
  const [entries, setEntries] = useState<ActTaskEntry[]>([]);
  const [entriesLoading, setEntriesLoading] = useState(false);
  const [dateFilter, setDateFilter] = useState("");
  const [editId, setEditId] = useState<ActTaskEntry["entry_id"] | null>(null);
  const [edit, setEdit] = useState<Draft>(blank);

  const loadTasks = async () => {
    try {
      const list = await fetchActMyTasks(instId, divId, staffId);
      setTasks(list);
      return list;
    } catch {
      toast.error("Could not load your tasks.");
      return tasks;
    } finally {
      setLoaded(true);
    }
  };

  const getEntries = (t: ActMyTask) =>
    fetchActTaskEntries(instId, divId, staffId, t.domain_id, t.job_id, t.task_id);

  useEffect(() => {
    if (instId && divId && staffId) loadTasks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setDraft = (key: string, patch: Partial<Draft>) =>
    setDrafts((p) => ({ ...p, [key]: { ...(p[key] ?? blank), ...patch } }));

  // ─── Save from the task row ────────────────────────────────────────────────

  const saveOne = async (t: ActMyTask) => {
    const d = drafts[taskKey(t)] ?? blank;
    const fail = (msg: string) => {
      toast.error(`${t.task_title}: ${msg}`);
    };
    const problem = validate(d);
    if (problem) return fail(problem);
    try {
      if (overlaps(await getEntries(t), d)) return fail("This time overlaps an earlier entry");
      const res = await addActTaskEntry({
        ...ids,
        ...keyOf(t),
        task_type_id: t.task_id,
        entry_task_description: d.description.trim(),
        start_time: d.start_time,
        end_time: d.end_time,
        remarks: "",
        activity_date: todayStr(),
        user_id: staffId,
      });
      if (!res.ok) return fail(res.message || "Failed to save entry");
      toast.success(`${t.task_title}: entry saved`);
      setDrafts((p) => ({ ...p, [taskKey(t)]: blank }));
    } catch {
      fail("Failed to save entry");
    }
  };

  const save = async (list: ActMyTask[]) => {
    setSaving(true);
    for (const t of list) await saveOne(t);
    await loadTasks();
    setSaving(false);
  };

  const pending = tasks.filter((t) => !isLocked(t) && isFilled(drafts[taskKey(t)]));

  // ─── View ──────────────────────────────────────────────────────────────────

  const loadView = async (t: ActMyTask) => {
    setEntriesLoading(true);
    try {
      setEntries(await getEntries(t));
    } catch {
      setEntries([]);
      toast.error("Could not load work view.");
    } finally {
      setEntriesLoading(false);
    }
  };

  const openView = (t: ActMyTask) => {
    setViewTask(t);
    setEntries([]);
    setDateFilter("");
    setEditId(null);
    loadView(t);
  };

  // runs an update / delete / status call, then reloads the open view
  const act = async (call: () => Promise<{ ok: boolean; message?: string }>, done: string) => {
    if (!viewTask) return;
    setSaving(true);
    try {
      const res = await call();
      if (!res.ok) {
        toast.error(res.message || "Something went wrong");
        return;
      }
      toast.success(res.message || done);
      setEditId(null);
      const list = await loadTasks();
      setViewTask(list.find((t) => taskKey(t) === taskKey(viewTask)) ?? viewTask);
      await loadView(viewTask);
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const updateEntry = (e: ActTaskEntry) => {
    if (!viewTask) return;
    const problem = validate(edit) || (overlaps(entries, edit, e.entry_id) ? "This time overlaps another entry" : "");
    if (problem) return toast.error(problem);
    act(
      () =>
        updateActTaskEntry({
          ...ids,
          ...keyOf(viewTask),
          entry_id: e.entry_id,
          task_type_id: viewTask.task_id,
          entry_task_description: edit.description.trim(),
          start_time: edit.start_time,
          end_time: edit.end_time,
          remarks: e.remarks || "",
          activity_date: todayStr(),
          user_id: staffId,
        }),
      "Work entry updated"
    );
  };

  const deleteEntry = (e: ActTaskEntry) => {
    if (!viewTask || !window.confirm(`Delete the entry ${hhmm(e.start_time)} – ${hhmm(e.end_time)}?`)) return;
    act(() => deleteActTaskEntry({ ...ids, ...keyOf(viewTask), entry_id: e.entry_id }), "Work entry deleted");
  };

  const changeStatus = (next: TaskStatus) => {
    if (!viewTask) return;
    act(
      () => updateActTaskStatus({ ...ids, ...keyOf(viewTask), task_status: next, user_id: staffId }),
      "Task status updated"
    );
  };

  // New Entry in the popup jumps to that task's row
  const newEntry = () => {
    if (!viewTask) return;
    const k = taskKey(viewTask);
    setViewTask(null);
    setSearch("");
    setTimeout(() => document.getElementById(`from-${k}`)?.focus(), 0);
  };

  const q = search.trim().toLowerCase();
  const shown = tasks.filter((t) => !q || Object.values(t).join(" ").toLowerCase().includes(q));
  const shownEntries = entries.filter((e) => !dateFilter || day(e.activity_date) === dateFilter);
  const shownHours = shownEntries.reduce((s, e) => s + (Number(e.total_hours) || 0), 0);

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <>
      {saving && <Loader />}
      <div className="px-3 sm:px-5 py-2.5">
        {(!instId || !divId || !staffId) && (
          <p className="mb-2 text-sm text-amber-700" role="alert">Session details are missing. Please sign in again.</p>
        )}
        <div className="bg-white rounded-[14px] shadow-[0_10px_25px_rgba(0,0,0,0.08)] p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <h1 className="text-[15px] font-semibold text-slate-700">
              My Tasks, today {fmt(todayStr())}
            </h1>
            <input
              type="search"
              className={`${input} sm:!w-[220px]`}
              placeholder="Search my tasks"
              aria-label="Search my tasks"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className={`${grid} max-lg:hidden px-2.5 py-2 bg-[#f5f7f9] text-sm font-semibold`}>
            {["Domain", "Job", "Task", "From", "To", "Description", "Action"].map((h) => (
              <div key={h}>{h}</div>
            ))}
          </div>

          {loaded && shown.length === 0 && (
            <p className="py-8 text-center text-sm text-gray-500">
              {q ? "No tasks match your search." : "No tasks assigned to you."}
            </p>
          )}

          {shown.map((t) => {
            const k = taskKey(t);
            const d = drafts[k] ?? blank;
            const locked = isLocked(t);
            const off = locked || saving;
            return (
              <div key={k} className={`${grid} px-2.5 py-2.5 border-b border-[#e3e6ea] text-sm`}>
                <div><span className={mobileLabel}>Domain</span>{t.domain_name}</div>
                <div><span className={mobileLabel}>Job</span>{t.job_name}</div>
                <div className="col-span-2 lg:col-span-1 font-semibold break-words">
                  <span className={mobileLabel}>Task</span>{t.task_title}
                </div>
                <label>
                  <span className={mobileLabel}>From</span>
                  <input type="time" id={`from-${k}`} aria-label="From" className={input} disabled={off} value={d.start_time}
                    onChange={(e) => setDraft(k, { start_time: e.target.value })} />
                </label>
                <label>
                  <span className={mobileLabel}>To</span>
                  <input type="time" aria-label="To" className={input} disabled={off} value={d.end_time}
                    onChange={(e) => setDraft(k, { end_time: e.target.value })} />
                </label>
                <input type="text" aria-label="Description" className={`${input} col-span-2 lg:col-span-1`}
                  maxLength={1000} disabled={off} value={d.description}
                  placeholder={locked ? "Task completed" : "What did you work on?"}
                  onChange={(e) => setDraft(k, { description: e.target.value })} />
                <div className="col-span-2 lg:col-span-1 flex gap-1.5">
                  <button type="button" className={primary} disabled={off || !isFilled(d)} onClick={() => save([t])}>
                    Save
                  </button>
                  <button type="button" className={plain} onClick={() => openView(t)}>
                    <History size={14} /> View
                  </button>
                </div>
              </div>
            );
          })}

          <div className="mt-3 flex justify-end">
            <button type="button" className={primary} disabled={saving || !pending.length} onClick={() => save(pending)}>
              Save all entries ({pending.length})
            </button>
          </div>
        </div>
      </div>

      {viewTask && (
        <div className="fixed inset-0 z-[9000] flex items-center justify-center bg-slate-900/45 p-3">
          <div role="dialog" aria-modal="true" aria-label="Work View"
            className="flex w-full max-w-[1200px] max-h-[92vh] flex-col overflow-hidden rounded-2xl bg-white shadow-[0_20px_60px_rgba(0,0,0,0.2)]">
            <div className="flex shrink-0 items-center justify-between border-b border-[#e3e6ea] px-5 py-4">
              <h2 className="text-lg font-semibold text-slate-800">Work View</h2>
              <button type="button" className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100" aria-label="Close"
                onClick={() => setViewTask(null)}>
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 sm:p-5">
              <div className="rounded-xl border border-[#e3e6ea] bg-[#f5f7f9] p-3 sm:p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1 text-sm text-slate-800">
                    <div className="flex flex-wrap gap-x-6 gap-y-1">
                      <div><span className="text-gray-500">Domain : </span><b>{viewTask.domain_name}</b></div>
                      <div><span className="text-gray-500">Job : </span><b>{viewTask.job_name}</b></div>
                    </div>
                    <div className="break-words"><span className="text-gray-500">Task : </span><b>{viewTask.task_title}</b></div>
                  </div>
                  {isLocked(viewTask) ? (
                    <span className="rounded-full border border-[#b7e4c7] bg-[#e8f7ee] px-3 py-1.5 text-[13px] font-semibold text-[#166534]">
                      {taskStatusLabel(viewTask.task_status)}
                    </span>
                  ) : (
                    <select aria-label="Task status"
                      className="h-[32px] min-w-[170px] rounded-full border border-[#bfdbfe] bg-white px-3 text-[13px] font-semibold text-slate-700 disabled:bg-gray-100"
                      value={viewTask.task_status || "P"}
                      disabled={saving || entriesLoading || !entries.length}
                      title={entries.length ? "Change task status" : "Add an entry before changing the status"}
                      onChange={(e) => changeStatus(e.target.value as TaskStatus)}>
                      {TASK_STATUS_OPTIONS.map((s) => (
                        <option key={s.code} value={s.code}
                          disabled={s.code === "P" && (viewTask.task_status || "P") !== "P"}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                  <Stat label="Total Hours">{shownHours.toFixed(2)} h</Stat>
                  <Stat label="Entries">{entriesLoading ? "–" : shownEntries.length}</Stat>
                  <Stat label="Progress">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-200">
                        <div className="h-full bg-[#24a7f8]" style={{ width: `${viewTask.completion_pct ?? 0}%` }} />
                      </div>
                      <span className="text-xs">{viewTask.completion_pct ?? 0}%</span>
                    </div>
                  </Stat>
                  <Stat label="Assigned">{fmt(viewTask.assigned_date) || "–"}</Stat>
                  <Stat label="Assigned By">{viewTask.task_assigned_by || "–"}</Stat>
                </div>
              </div>

              <div className="my-3 flex flex-wrap items-center gap-2 text-sm">
                <label htmlFor="view-date" className="font-semibold text-gray-700">Date</label>
                <input id="view-date" type="date" className={`${input} !w-[170px]`} max={todayStr()} value={dateFilter}
                  onChange={(e) => { setDateFilter(e.target.value); setEditId(null); }} />
                {dateFilter && (
                  <button type="button" className={plain} onClick={() => setDateFilter("")}>Show all dates</button>
                )}
              </div>

              <div className="overflow-x-auto rounded-lg border border-[#e3e6ea]">
                <table className="w-full min-w-[720px] text-sm border-collapse">
                  <thead className="bg-[#f5f7f9]">
                    <tr>
                      {["S.No", "Date", "From", "To", "Hours", "Work Done", "Action"].map((h) => (
                        <th key={h} className={cell}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {shownEntries.length === 0 && (
                      <tr>
                        <td colSpan={7} className="p-5 text-center text-gray-500">
                          {entriesLoading ? "Loading…" : dateFilter ? "No entries on this date." : "No work logged yet."}
                        </td>
                      </tr>
                    )}
                    {shownEntries.map((r, i) => {
                      const editing = editId === r.entry_id;
                      const canModify = !isLocked(viewTask) && day(r.activity_date) === todayStr();
                      return (
                        <tr key={r.entry_id} className="hover:bg-[#fafbfc]">
                          <td className={cell}>{i + 1}</td>
                          <td className={`${cell} whitespace-nowrap`}>{fmt(r.activity_date)}</td>
                          <td className={cell}>
                            {editing ? (
                              <input type="time" aria-label="From" className={input} value={edit.start_time}
                                onChange={(e) => setEdit({ ...edit, start_time: e.target.value })} />
                            ) : hhmm(r.start_time)}
                          </td>
                          <td className={cell}>
                            {editing ? (
                              <input type="time" aria-label="To" className={input} value={edit.end_time}
                                onChange={(e) => setEdit({ ...edit, end_time: e.target.value })} />
                            ) : hhmm(r.end_time)}
                          </td>
                          <td className={cell}>{Number(r.total_hours).toFixed(2)}</td>
                          <td className={`${cell} break-words`}>
                            {editing ? (
                              <input type="text" aria-label="Description" className={input} maxLength={1000}
                                value={edit.description}
                                onChange={(e) => setEdit({ ...edit, description: e.target.value })} />
                            ) : r.entry_task_description}
                          </td>
                          <td className={cell}>
                            {!canModify ? "-" : editing ? (
                              <div className="flex justify-center gap-1.5">
                                <button type="button" className={primary} disabled={saving} onClick={() => updateEntry(r)}>Update</button>
                                <button type="button" className={plain} onClick={() => setEditId(null)}>Cancel</button>
                              </div>
                            ) : (
                              <div className="flex justify-center gap-1.5">
                                <button type="button" className={primary} aria-label="Edit entry" disabled={saving}
                                  onClick={() => {
                                    setEditId(r.entry_id);
                                    setEdit({
                                      start_time: hhmm(r.start_time),
                                      end_time: hhmm(r.end_time),
                                      description: r.entry_task_description || "",
                                    });
                                  }}>
                                  <Pencil size={14} /> Edit
                                </button>
                                <button type="button" className={danger} aria-label="Delete entry" disabled={saving}
                                  onClick={() => deleteEntry(r)}>
                                  <Trash2 size={14} /> Delete
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  {shownEntries.length > 0 && (
                    <tfoot>
                      <tr className="bg-[#f5f7f9] font-semibold">
                        <td colSpan={4} className="px-2.5 py-2 text-right">Total Hours</td>
                        <td className="px-2.5 py-2 text-center">{shownHours.toFixed(2)}</td>
                        <td colSpan={2} />
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>

              <div className="mt-3 text-xs text-gray-500">
                {isLocked(viewTask)
                  ? "This task is completed. Entries and status can no longer be changed."
                  : "Only today's entries can be updated or deleted. Earlier entries are read-only."}
              </div>
              <div className="mt-4 flex justify-end gap-2 border-t border-[#e3e6ea] pt-3">
                <button type="button" className={`${btn} min-w-[120px] bg-gray-300 border-2 border-gray-900 text-gray-900`}
                  onClick={() => setViewTask(null)} disabled={saving}>
                  Close
                </button>
                {!isLocked(viewTask) && (
                  <button type="button" className={`${primary} min-w-[120px]`} onClick={newEntry} disabled={saving}>
                    New Entry
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default AssignedTaskEntry;