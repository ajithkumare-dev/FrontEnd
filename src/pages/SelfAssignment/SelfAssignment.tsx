import React, { useEffect, useMemo, useState } from "react";
import { History, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "react-toastify";
import { useLocation } from "react-router-dom";
import Loader from "../../components/Loader/Loader";
import CommonDataTable, { type ColumnDef } from "../../components/Table/CommonDataTable";
import { exportCopy, exportCSV, exportExcel, exportPDF } from "../../utils/exportUtils";
import { fetchProjectList, type ProjectItem } from "../../api/ProjectApiService";
import { fetchInstitutionList, type InstitutionData } from "../../api/loginApiServices";
import { getPrjmodule } from "../../api/ModuleApiService";
import { deleteTaskAssignment, insertTaskAssignment, listTaskAssignments, updateTaskAssignment,
  type TaskAssignmentListResponse } from "../../api/TaskAssignApiServices";
import { fetchStaffDetails, type StaffDetailsRow } from "../../api/TransactionApiService";
import { getTaskList, type TaskResponse } from "../../api/TaskApiServices";
import WorkHistoryModal from "../../components/TaskAssignment/WorkHistoryModal";
import TaskModal from "../../components/TaskAssignment/TaskModel";
import { Modal, Progress, cls, fmt, inputCls, statusClass, statusLabel } from "../../components/TaskAssignment/taskUi";

const DIV_ID = 1;
// Institutions are loaded by page path. Change this if SelfAssignment gets its own menu rights.

const ui = {
  panel: "bg-white rounded-[14px] shadow-[0_10px_25px_rgba(0,0,0,0.08)] mt-2.5",
  control:
    "h-[34px] rounded-md border border-gray-300 bg-white px-2.5 text-sm text-slate-700 focus:outline-none focus:border-[#24a7f8] focus:ring-1 focus:ring-[#24a7f8]",
  table:
    "pb-1 [&_table]:border-collapse [&_table]:text-sm [&_th]:bg-[#e3f0ff] [&_th]:px-2.5 [&_th]:py-2.5 [&_th]:font-semibold [&_th]:text-slate-700 " +
    "[&_td]:px-2.5 [&_td]:py-2 [&_td]:align-middle [&_th]:border [&_td]:border [&_th]:border-[#e3e6ea] [&_td]:border-[#e3e6ea] [&_tbody_tr:hover]:bg-[#fafbfc]",
};

interface ModuleOption { MODULE_ID: number; MODULE_NAME: string; }

interface Assignment {
  PROJECT_ID: number;
  MODULE_ID: number;
  TASK_ID: number;
  TASK_TITLE: string;
  TASK_ASSIGNED_BY: string;
  ASSIGNED_DATE: string;
  employees: { EMP_ID: string; TASK_STATUS: string; COMPLETION_PERCENT: number }[];
}

// taskId null = new assignment
interface Form {
  taskId: number | null;
  projectId: number | null;
  moduleId: number | null;
  title: string;
  date: string;
}

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const fetchModules = async (instId: number, projectId: number): Promise<ModuleOption[]> => {
  try {
    return (await getPrjmodule({ INST_ID: instId, DIV_ID, PROJECT_ID: projectId })) as unknown as ModuleOption[];
  } catch {
    return [];
  }
};

const avgProgress = (a: Assignment) =>
  a.employees.reduce((s, e) => s + (Number(e.COMPLETION_PERCENT) || 0), 0) / (a.employees.length || 1);

const SelfAssignment: React.FC = () => {
  const staffId = (sessionStorage.getItem("StaffId") ?? "").trim();
  const isMe = (id?: string) => (id ?? "").trim().toLowerCase() === staffId.toLowerCase();

  const [insts, setInsts] = useState<InstitutionData[]>([]);
  const [instId, setInstId] = useState(() => Number(sessionStorage.getItem("inst_id")) || 1);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [filterProjectId, setFilterProjectId] = useState<number | null>(null);
  const [staffList, setStaffList] = useState<StaffDetailsRow[]>([]);
  const [listRows, setListRows] = useState<TaskAssignmentListResponse[]>([]);
  const [moduleNames, setModuleNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");
  const [pageSize, setPageSize] = useState(25);
  const [currentPage, setCurrentPage] = useState(1);
  const [sort, setSort] = useState<{ key: string | null; direction: "asc" | "desc" }>({ key: null, direction: "asc" });
  const [expandedRows, setExpandedRows] = useState(new Set<number>());

  const [form, setForm] = useState<Form | null>(null);
  const [modules, setModules] = useState<ModuleOption[]>([]);
  const [tasks, setTasks] = useState<TaskResponse[]>([]);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [history, setHistory] = useState<Assignment | null>(null);
  const [toDelete, setToDelete] = useState<Assignment | null>(null);

  const location = useLocation();
  const path = location.pathname.replace("/", "");

  // ---------- loading ----------

  useEffect(() => {
    (async () => {
      try {
        const res = await fetchInstitutionList(path, 0);
        if (res.status !== 200 || res.data.length === 0) return;
        setInsts(res.data);
        if (!sessionStorage.getItem("inst_id")) {
          const first = Number(res.data[0].inst_id);
          setInstId(first);
          sessionStorage.setItem("inst_id", String(first));
        }
      } catch (error) {
        console.error("Failed to load institutions:", error);
      }
    })();
  }, []);

  const loadAssignments = async () => {
    setLoading(true);
    try {
      // all rows are needed to know which tasks are already assigned
      const data = await listTaskAssignments({ INST_ID: instId, DIV_ID, PROJECT_ID: null });
      setListRows(data);
      const ids = [...new Set(data.map((r) => r.PROJECT_ID))];
      const lists = await Promise.all(ids.map((id) => fetchModules(instId, id)));
      const names: Record<string, string> = {};
      lists.forEach((list, i) => list.forEach((m) => (names[`${ids[i]}-${m.MODULE_ID}`] = m.MODULE_NAME)));
      setModuleNames(names);
    } catch (error) {
      console.error("Failed to fetch task assignments", error);
      toast.error("Could not load your assignments. Please try again.");
      setListRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!instId) {
      setProjects([]);
      setListRows([]);
      setStaffList([]);
      return;
    }
    fetchProjectList({ inst_id: instId, div_id: DIV_ID }).then(setProjects).catch(() => setProjects([]));
    fetchStaffDetails({ INST_ID: instId, DIV_ID }).then(setStaffList);
    loadAssignments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [instId]);

  useEffect(() => {
    setModules([]);
    if (form?.projectId) fetchModules(instId, form.projectId).then(setModules);
  }, [instId, form?.projectId]);

  useEffect(() => {
    setTasks([]);
    if (!form?.projectId || !form?.moduleId) return;
    let ignore = false;
    getTaskList({ INST_ID: instId, DIV_ID, PROJECT_ID: form.projectId, MODULE_ID: form.moduleId })
      .then((data) => { if (!ignore) setTasks(data); })
      .catch(() => toast.error("Could not load tasks."));
    return () => { ignore = true; };
  }, [instId, form?.projectId, form?.moduleId]);

  // ---------- derived data ----------

  const empLabel = (id: string) => {
    const s = staffList.find((x) => x.Staff_Id === id);
    return s ? `${s.Staff_Name}(${s.Staff_Id})` : id;
  };
  const projectLabel = (id: number) => projects.find((p) => p.project_id === id)?.project_name ?? String(id);
  const moduleLabel = (pid: number, mid: number) => moduleNames[`${pid}-${mid}`] ?? String(mid);

  // only tasks I assigned to myself
  const mine = useMemo(() => {
    const map = new Map<string, Assignment>();
    listRows.forEach((r) => {
      const key = `${r.PROJECT_ID}-${r.MODULE_ID}-${r.TASK_ID}`;
      const a = map.get(key) ?? { ...r, employees: [] };
      a.employees.push({ EMP_ID: r.STAFF_ID, TASK_STATUS: r.TASK_STATUS, COMPLETION_PERCENT: r.COMPLETION_PERCENT });
      map.set(key, a);
    });
    return [...map.values()].filter(
      (a) => isMe(a.TASK_ASSIGNED_BY) && a.employees.some((e) => isMe(e.EMP_ID)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listRows, staffId]);

  const sortValue = (a: Assignment, key: string): string | number => {
    if (key === "PROJECT_ID") return projectLabel(a.PROJECT_ID);
    if (key === "MODULE_ID") return moduleLabel(a.PROJECT_ID, a.MODULE_ID);
    if (key === "progress") return avgProgress(a);
    return String((a as any)[key] ?? "");
  };

  const q = search.trim().toLowerCase();
  const filtered = mine.filter(
    (a) =>
      (filterProjectId === null || a.PROJECT_ID === filterProjectId) &&
      (!q ||
        [a.TASK_ID, projectLabel(a.PROJECT_ID), moduleLabel(a.PROJECT_ID, a.MODULE_ID), a.TASK_TITLE,
          fmt(a.ASSIGNED_DATE), ...a.employees.map((e) => statusLabel(e.TASK_STATUS))]
          .join(" ").toLowerCase().includes(q)),
  );

  const sortKey = sort.key;
  const sorted = sortKey
    ? [...filtered].sort(
        (a, b) =>
          String(sortValue(a, sortKey)).localeCompare(String(sortValue(b, sortKey)), undefined, { numeric: true }) *
          (sort.direction === "asc" ? 1 : -1),
      )
    : filtered;

  const totalPages = Math.ceil(sorted.length / pageSize) || 1;
  const page = Math.min(currentPage, totalPages);
  const startIndex = (page - 1) * pageSize;
  const pageRows = sorted.slice(startIndex, startIndex + pageSize);

  useEffect(() => { setCurrentPage(1); }, [search, pageSize, instId, filterProjectId]);
  useEffect(() => { setExpandedRows(new Set()); }, [listRows, search, pageSize, currentPage, sort, filterProjectId]);

  // ---------- actions ----------

  const runExport = async (type: string) => {
    const data = sorted.map((a) => ({
      "Task ID": a.TASK_ID,
      Project: projectLabel(a.PROJECT_ID),
      Module: moduleLabel(a.PROJECT_ID, a.MODULE_ID),
      Task: a.TASK_TITLE || "-",
      "Assigned Date": fmt(a.ASSIGNED_DATE),
      Status: a.employees.filter((e) => isMe(e.EMP_ID)).map((e) => statusLabel(e.TASK_STATUS)).join(", "),
      "Progress %": Math.round(avgProgress(a)),
    }));
    if (data.length === 0) return toast.warning("No data to export");
    try {
      if (type === "copy") {
        await exportCopy(data);
        toast.success("Copied to clipboard");
      } else if (type === "excel") exportExcel(data, "self-assignments.xlsx");
      else if (type === "csv") exportCSV(data, "self-assignments.csv");
      else exportPDF(data, "self-assignments.pdf", "Self Assignments");
    } catch {
      toast.error("Export failed");
    }
  };

  const openAdd = () => setForm({ taskId: null, projectId: null, moduleId: null, title: "", date: today() });

  const openEdit = (a: Assignment) =>
    setForm({
      taskId: a.TASK_ID, projectId: a.PROJECT_ID, moduleId: a.MODULE_ID,
      title: a.TASK_TITLE, date: (a.ASSIGNED_DATE || "").slice(0, 10),
    });

  const isAssigned = (taskId: number) =>
    listRows.some((r) => r.PROJECT_ID === form?.projectId && r.MODULE_ID === form?.moduleId && r.TASK_ID === taskId);

  // id of the task picked in the popup
  const [pickedTaskId, setPickedTaskId] = useState<number | null>(null);

  const selectTask = (task?: TaskResponse) => {
    setPickedTaskId(task?.TASK_ID ?? null);
    setForm((f) => f && { ...f, title: task?.TASK_TITLE ?? "" });
  };

  const closeForm = () => {
    if (saving) return;
    setForm(null);
    setPickedTaskId(null);
    setIsTaskModalOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    if (!staffId) return toast.error("User session not found. Please log in again.");
    const taskId = form.taskId ?? pickedTaskId;
    if (!form.projectId || !form.moduleId || !taskId || !form.date)
      return toast.error("Select domain, job, task and date");

    const body = {
      INST_ID: instId, DIV_ID, PROJECT_ID: form.projectId, MODULE_ID: form.moduleId,
      TASK_TITLE: form.title.trim(), ASSIGNED_DATE: form.date, Details: [{ EMP_ID: staffId }],
    };

    setSaving(true);
    try {
      if (form.taskId !== null) {
        toast.success(await updateTaskAssignment({ ...body, TASK_ID: taskId, UPDATED_USER_ID: staffId }));
      } else {
        const res = await insertTaskAssignment({ ...body, TASK_ID: taskId, TASK_ASSIGNED_BY: staffId, USER_ID: staffId });
        toast.success(`${res.message} Task ID: ${res.taskId}`);
      }
      setForm(null);
      setPickedTaskId(null);
      await loadAssignments();
    } catch (error: any) {
      toast.error(error.message || "An error occurred while saving.");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    const a = toDelete;
    if (!a) return;
    setToDelete(null);
    setSaving(true);
    try {
      toast.success(await deleteTaskAssignment({
        INST_ID: instId, DIV_ID, PROJECT_ID: a.PROJECT_ID, MODULE_ID: a.MODULE_ID, TASK_ID: a.TASK_ID,
      }));
      await loadAssignments();
    } catch (error: any) {
      toast.error(error.message || "Failed to delete task.");
    } finally {
      setSaving(false);
    }
  };

  // ---------- table ----------

  const columns: ColumnDef<Assignment>[] = [
    { label: "S.No", key: "serial", sortable: false, priority: 9 },
    { label: "Domain Name", key: "PROJECT_ID", sortable: true, priority: 3, render: (a) => projectLabel(a.PROJECT_ID) },
    { label: "Jobs Name", key: "MODULE_ID", sortable: true, priority: 5, render: (a) => moduleLabel(a.PROJECT_ID, a.MODULE_ID) },
    { label: "Task ID", key: "TASK_ID", sortable: true, priority: 8 },
    {
      label: "Task", key: "TASK_TITLE", sortable: true, priority: 1, align: "left",
      render: (a) => <span className="inline-block min-w-[160px] max-w-[280px] break-words">{a.TASK_TITLE || "-"}</span>,
    },
    { label: "Assigned By", key: "TASK_ASSIGNED_BY", sortable: true, priority: 7, render: (a) => a.TASK_ASSIGNED_BY || "-" },
    {
      label: "Employees", key: "employees", sortable: false, priority: 2,
      render: (a) => (
        <div className="flex flex-wrap justify-center gap-x-3 gap-y-1">
          {a.employees.map((emp) => (
            <span key={emp.EMP_ID}
              className={`${statusClass(emp.TASK_STATUS)} !min-w-0 !p-0 !bg-transparent !border-0 !rounded-none !shadow-none !cursor-default`}>
              {empLabel(emp.EMP_ID)} · {statusLabel(emp.TASK_STATUS)}
            </span>
          ))}
        </div>
      ),
    },
    {
      label: "Assigned Date", key: "ASSIGNED_DATE", sortable: true, priority: 6,
      render: (a) => <span className="whitespace-nowrap">{fmt(a.ASSIGNED_DATE)}</span>,
    },
    { label: "Progress", key: "progress", sortable: true, priority: 4, render: (a) => <Progress value={avgProgress(a)} /> },
    {
      label: "Action", key: "action", sortable: false, priority: 10, align: "center",
      render: (a) => (
        <div className="flex justify-center gap-1">
          {/* Update / Delete affect every employee, so hide them on shared tasks */}
          {a.employees.every((e) => isMe(e.EMP_ID)) && (
            <>
              <button type="button" className={`${cls.btnPrimary} ${cls.btnSm}`} title="Edit" aria-label="Edit" onClick={() => openEdit(a)}>
                <Pencil size={14} />
              </button>
              <button type="button" className={`${cls.btnDanger} ${cls.btnSm}`} title="Delete" aria-label="Delete" onClick={() => setToDelete(a)}>
                <Trash2 size={14} />
              </button>
            </>
          )}
          <button type="button" className={`${cls.btnSecondary} ${cls.btnSm}`} title="View" aria-label="View" onClick={() => setHistory(a)}>
            <History size={14} />
          </button>
        </div>
      ),
    },
  ];

  // ---------- render ----------

  return (
    <>
      {saving && <Loader />}
      <div className="px-3 sm:px-5 pb-5">
        <div className={ui.panel}>
          <div className="flex flex-wrap items-center justify-between gap-2.5 px-3 sm:px-4 pt-3">
            <div className="flex flex-wrap items-center gap-2.5 text-sm">
              <select aria-label="Institution" className={ui.control} value={instId}
                onChange={(e) => {
                  setInstId(Number(e.target.value));
                  setFilterProjectId(null);
                  sessionStorage.setItem("inst_id", e.target.value);
                }}>
                <option value={0}>Select Institution</option>
                {insts.map((i) => <option key={i.inst_id} value={i.inst_id}>{i.comp_name_display}</option>)}
              </select>
              <select aria-label="Domain" className={ui.control} value={filterProjectId ?? ""}
                onChange={(e) => setFilterProjectId(Number(e.target.value) || null)}>
                <option value="">All Domains</option>
                {projects.map((p) => <option key={p.project_id} value={p.project_id}>{p.project_name}</option>)}
              </select>
            </div>
            <div className="flex items-center gap-2.5">
              <select aria-label="Export" className={ui.control} value=""
                onChange={(e) => runExport(e.target.value)}>
                <option value="" disabled>Export</option>
                <option value="copy">Copy</option>
                <option value="excel">Excel</option>
                <option value="csv">CSV</option>
                <option value="pdf">PDF</option>
              </select>
              <button type="button" className={cls.btnPrimary} onClick={openAdd} disabled={!instId || !staffId}>
                <Plus size={14} className="mr-[5px]" />
                Add Assignment
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 px-3 sm:px-4 py-3 text-sm text-slate-700">
            <label className="flex items-center gap-2">
              Show
              <select className={`${ui.control} w-[72px]`} value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))}>
                {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
              entries
            </label>
            <div className="relative w-full sm:w-[260px]">
              <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input type="text" className={`${ui.control} w-full !pl-8`} placeholder="Search Assignments"
                aria-label="Search assignments" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </div>

          <div className={ui.table}>
            {loading ? (
              <div className="p-5 text-center text-sm opacity-70">Loading…</div>
            ) : (
              <CommonDataTable<Assignment>
                autoFit
                columns={columns}
                data={pageRows}
                sortConfig={sort}
                onSort={(key: string) =>
                  setSort((p) => ({ key, direction: p.key === key && p.direction === "asc" ? "desc" : "asc" }))
                }
                startIndex={startIndex}
                expandedRows={expandedRows}
                onToggleRow={(index: number) =>
                  setExpandedRows((prev) => {
                    const next = new Set(prev);
                    next.has(index) ? next.delete(index) : next.add(index);
                    return next;
                  })
                }
              />
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e3e6ea] px-3 sm:px-4 py-3 text-sm text-slate-700">
            <span>
              Showing {sorted.length ? startIndex + 1 : 0} to {Math.min(startIndex + pageSize, sorted.length)} of {sorted.length}
            </span>
            <div className="flex items-center gap-3">
              <button type="button" className={`${ui.control} disabled:opacity-50`} disabled={page === 1} onClick={() => setCurrentPage(page - 1)}>Prev</button>
              <span>Page {page} / {totalPages}</span>
              <button type="button" className={`${ui.control} disabled:opacity-50`} disabled={page >= totalPages} onClick={() => setCurrentPage(page + 1)}>Next</button>
            </div>
          </div>
        </div>
      </div>

      {form && (
        <Modal title={form.taskId !== null ? "Edit Assignment" : "Add New Assignment"} dismissOnBackdrop={false} onClose={closeForm}>
          <form onSubmit={handleSubmit} noValidate>
            <div className={`${cls.field} mb-3`}>
              <label className={cls.label}>Institution</label>
              <input className={cls.input} disabled
                value={insts.find((i) => Number(i.inst_id) === instId)?.comp_name_display ?? ""} />
            </div>

            <div className={cls.grid2}>
              <div className={cls.field}>
                <label htmlFor="sa-project" className={cls.label}>Domain *</label>
                <select id="sa-project" className={inputCls(undefined)} disabled={form.taskId !== null}
                  value={form.projectId ?? ""}
                  onChange={(e) => {
                    setForm({ ...form, projectId: Number(e.target.value) || null, moduleId: null, title: "" });
                    setPickedTaskId(null);
                  }}>
                  <option value="">Select Domain</option>
                  {projects.map((p) => <option key={p.project_id} value={p.project_id}>{p.project_name}</option>)}
                </select>
              </div>
              <div className={cls.field}>
                <label htmlFor="sa-module" className={cls.label}>Job *</label>
                <select id="sa-module" className={inputCls(undefined)} disabled={form.taskId !== null || !form.projectId}
                  value={form.moduleId ?? ""}
                  onChange={(e) => {
                    setForm({ ...form, moduleId: Number(e.target.value) || null, title: "" });
                    setPickedTaskId(null);
                  }}>
                  <option value="">{form.projectId ? "Select Job" : "Select a domain first"}</option>
                  {modules.map((m) => <option key={m.MODULE_ID} value={m.MODULE_ID}>{m.MODULE_NAME}</option>)}
                </select>
              </div>
            </div>

            <div className={`${cls.field} mb-3`}>
              <label htmlFor="sa-task" className={cls.label}>Task *</label>
              <div className="flex flex-col sm:flex-row gap-2">
                <select id="sa-task" className={`${inputCls(undefined)} flex-1 min-w-0`}
                  disabled={form.taskId !== null || !form.moduleId}
                  value={form.taskId ?? pickedTaskId ?? ""}
                  onChange={(e) => selectTask(tasks.find((t) => t.TASK_ID === Number(e.target.value)))}>
                  {form.taskId !== null ? (
                    <option value={form.taskId}>{form.title}</option>
                  ) : (
                    <>
                      <option value="">{form.moduleId ? "Select Task" : "Select a job first"}</option>
                      {tasks.map((t) => (
                        <option key={t.TASK_ID} value={t.TASK_ID} disabled={isAssigned(t.TASK_ID)}>
                          {t.TASK_TITLE}{isAssigned(t.TASK_ID) ? " (already assigned)" : ""}
                        </option>
                      ))}
                    </>
                  )}
                </select>
                {form.taskId === null && (
                  <button type="button" className={`${cls.btnDetails} ${cls.btnSm}`} disabled={!form.moduleId}
                    onClick={() => setIsTaskModalOpen(true)}>
                    <Plus size={14} className="mr-[5px]" />
                    Add Task
                  </button>
                )}
              </div>
            </div>

            <div className={`${cls.field} mb-3`}>
              <label htmlFor="sa-date" className={cls.label}>Assigned Date *</label>
              <input id="sa-date" type="date" className={inputCls(undefined)} value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>

            <div className={`${cls.field} mb-4`}>
              <label htmlFor="sa-emp" className={cls.label}>Employee *</label>
              <input id="sa-emp" className={cls.input} disabled value={empLabel(staffId)} />
            </div>

            <div className={`${cls.modalActions} border-t border-[#e3e6ea] pt-3`}>
              <button type="button" className={cls.btnCancel} onClick={closeForm} disabled={saving}>Cancel</button>
              <button type="submit" className={cls.btnPrimary} disabled={saving}>
                {form.taskId !== null ? "Update Assignment" : "Save Assignment"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {isTaskModalOpen && form?.projectId && form.moduleId && (
        <TaskModal
          instId={instId}
          divId={DIV_ID}
          projectId={form.projectId}
          moduleId={form.moduleId}
          projectName={projectLabel(form.projectId)}
          moduleName={modules.find((m) => m.MODULE_ID === form.moduleId)?.MODULE_NAME ?? String(form.moduleId)}
          existingTasks={tasks}
          onClose={() => setIsTaskModalOpen(false)}
          onAdded={(list, added) => {
            setTasks(list);
            if (added) selectTask(added);
            setIsTaskModalOpen(false);
          }}
        />
      )}

      {history && (
        <WorkHistoryModal
          instId={instId}
          divId={DIV_ID}
          projectId={history.PROJECT_ID}
          moduleId={history.MODULE_ID}
          taskId={history.TASK_ID}
          taskTitle={history.TASK_TITLE}
          projectName={projectLabel(history.PROJECT_ID)}
          moduleName={moduleLabel(history.PROJECT_ID, history.MODULE_ID)}
          employees={history.employees}
          initialEmpId={history.employees.find((e) => isMe(e.EMP_ID))?.EMP_ID ?? ""}
          empLabel={empLabel}
          onClose={() => setHistory(null)}
        />
      )}

      {toDelete && (
        <Modal size="sm" elevated title="Delete assignment?" onClose={() => setToDelete(null)}>
          <p className="mb-4 text-sm text-gray-700">
            This will permanently delete task {toDelete.TASK_ID} ("{toDelete.TASK_TITLE}").
          </p>
          <div className={cls.modalActions}>
            <button type="button" className={cls.btnCancel} onClick={() => setToDelete(null)}>Cancel</button>
            <button type="button" className={cls.btnDangerSolid} onClick={confirmDelete}>Delete assignment</button>
          </div>
        </Modal>
      )}
    </>
  );
};

export default SelfAssignment;