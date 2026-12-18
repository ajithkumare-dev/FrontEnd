import React, { useState, useEffect, useMemo, useRef } from "react";
import { ChevronDown, History, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "react-toastify";
import { useLocation } from "react-router-dom";
import Loader from "../../components/Loader/Loader";
import { fetchProjectList, type ProjectItem } from "../../api/ProjectApiService";
import { fetchInstitutionList, type InstitutionData, } from "../../api/loginApiServices";
import { getPrjmodule } from "../../api/ModuleApiService";
import { deleteTaskAssignment, insertTaskAssignment, listTaskAssignments, updateTaskAssignment,
  type TaskAssignmentDtItem, type TaskAssignmentListResponse, } from "../../api/TaskAssignApiServices";
import { fetchStaffDetails, type StaffDetailsRow, } from "../../api/TransactionApiService";
import WorkHistoryModal from "../../components/TaskAssignment/WorkHistoryModal";
import { FieldError, Modal, Progress, cls, fmt, inputCls, statusClass, statusLabel, } from "../../components/TaskAssignment/taskUi";
import { getTaskList, type TaskResponse } from "../../api/TaskApiServices";
import TaskModal from "../../components/TaskAssignment/TaskModel";

const DEFAULT_DIV_ID = 1;

// ─── Types ──────────────────────────────────────────────────────────────────────

interface ModuleOption {
  MODULE_ID: number;
  MODULE_NAME: string;
}

interface Row {
  key: string;
  EMP_ID: string;
  persisted: boolean;
  EMP_TEXT: string;
  EMP_NAME: string;
}

interface AssignmentSummary {
  key: string;
  PROJECT_ID: number;
  MODULE_ID: number;
  TASK_ID: number;
  TASK_TITLE: string;
  TASK_ASSIGNED_BY: string;
  ASSIGNED_DATE: string;
  employees: {
    EMP_ID: string;
    TASK_STATUS: string;
    COMPLETION_PERCENT: number;
  }[];
}

type ConfirmState = {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void | Promise<void>;
} | null;

// ─── Helpers ────────────────────────────────────────────────────────────────────

let rowSeq = 0;
const newRow = (): Row => ({
  key: String(++rowSeq),
  EMP_ID: "",
  persisted: false,
  EMP_TEXT: "",
  EMP_NAME: "",
});

const today = () => new Date().toISOString().split("T")[0];
const toDateInput = (value?: string | null) =>
  value ? value.slice(0, 10) : "";

const staffLabel = (name?: string, id?: string) => `${name ?? ""}(${id ?? ""})`;

const fetchModules = async (
  instId: number,
  projectId: number,
): Promise<ModuleOption[]> => {
  try {
    return (await getPrjmodule({
      INST_ID: instId,
      DIV_ID: DEFAULT_DIV_ID,
      PROJECT_ID: projectId,
    })) as unknown as ModuleOption[];
  } catch {
    return [];
  }
};

// ─── Page ───────────────────────────────────────────────────────────────────────

const TaskAssignment: React.FC = () => {
  const [insts, setInsts] = useState<InstitutionData[]>([]);

  const [selectedinstId, setSelectedinstId] = useState(() => {
    const savedInstId = sessionStorage.getItem("inst_id");
    return savedInstId ? Number(savedInstId) : 1;
  });

  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [filterProjectId, setFilterProjectId] = useState<number | null>(null);
  const [search, setSearch] = useState("");

  const [listRows, setListRows] = useState<TaskAssignmentListResponse[]>([]);
  const [moduleNames, setModuleNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState<boolean>(false);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingTaskId, setEditingTaskId] = useState<number | null>(null);
  const [formProjectId, setFormProjectId] = useState<number | null>(null);
  const [formModuleId, setFormModuleId] = useState<number | null>(null);
  const [modalModules, setModalModules] = useState<ModuleOption[]>([]);
  const [taskTitle, setTaskTitle] = useState("");

  const [formTaskId, setFormTaskId] = useState<number | null>(null);
  const [modalTasks, setModalTasks] = useState<TaskResponse[]>([]);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);

  const [staffList, setStaffList] = useState<StaffDetailsRow[]>([]);
  const [empSuggestRow, setEmpSuggestRow] = useState<string | null>(null);
  const [assignedDate, setAssignedDate] = useState(today());
  const [rows, setRows] = useState<Row[]>([newRow()]);
  const [submitted, setSubmitted] = useState(false);
  const baseForm = useRef("");

  const [historyView, setHistoryView] =
    useState<{ a: AssignmentSummary; empId: string } | null>(null);

  const [confirm, setConfirm] = useState<ConfirmState>(null);

  const location = useLocation();
  const path = location.pathname.replace("/", "");

  // ---------- institutions ----------

  useEffect(() => {
    loadInstitutions();
  }, []);

  const loadInstitutions = async () => {
    try {
      const response = await fetchInstitutionList(path, 0);

      if (response.status === 200 && response.data.length > 0) {
        setInsts(response.data);
        const savedInstId = sessionStorage.getItem("inst_id");
        if (savedInstId != null) {
          setSelectedinstId(Number(savedInstId));
        } else {
          const firstId = Number(response.data[0].inst_id);
          setSelectedinstId(firstId);
          sessionStorage.setItem("inst_id", String(firstId));
        }
      } else {
        setInsts([]);
      }
    } catch (error) {
      console.error("Failed to load institutions:", error);
      setInsts([]);
    }
  };

  const handleInstitutionChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const instId = e.target.value === "" ? 0 : Number(e.target.value);
    setSelectedinstId(instId);
    setFilterProjectId(null);
    sessionStorage.setItem("inst_id", String(instId));
  };

  // ---------- projects ----------

  const fetchProjects = async () => {
    try {
      const data = await fetchProjectList({
        inst_id: selectedinstId,
        div_id: DEFAULT_DIV_ID,
      });
      setProjects(data);
    } catch (error) {
      console.error("Failed to fetch projects", error);
      setProjects([]);
    }
  };

  // ---------- staff ----------

  useEffect(() => {
    if (selectedinstId === 0) {
      setStaffList([]);
      return;
    }
    (async () => {
      try {
        const data = await fetchStaffDetails({
          INST_ID: selectedinstId,
          DIV_ID: DEFAULT_DIV_ID,
        });
        setStaffList(data);
      } catch (error) {
        console.error("Failed to load staff list", error);
        setStaffList([]);
      }
    })();
  }, [selectedinstId]);

  const empLabel = (id: string) => {
    const s = staffList.find((x) => x.Staff_Id === id);
    return s ? staffLabel(s.Staff_Name, s.Staff_Id) : id;
  };

  // ---------- assignments grid ----------

  const resolveNames = async (data: TaskAssignmentListResponse[]) => {
    const projectIds = [...new Set(data.map((r) => r.PROJECT_ID))];
    const moduleResults = await Promise.all(
      projectIds.map(async (pid) => ({
        pid,
        list: await fetchModules(selectedinstId, pid),
      })),
    );
    setModuleNames((prev) => {
      const next = { ...prev };
      moduleResults.forEach(({ pid, list }) =>
        list.forEach((m) => (next[`${pid}-${m.MODULE_ID}`] = m.MODULE_NAME)),
      );
      return next;
    });
  };

  const fetchAssignments = async () => {
    setLoading(true);
    try {
      const data = await listTaskAssignments({
        INST_ID: selectedinstId,
        DIV_ID: DEFAULT_DIV_ID,
        PROJECT_ID: filterProjectId,
      });
      setListRows(data);
      resolveNames(data);
    } catch (error) {
      console.error("Failed to fetch task assignments", error);
      toast.error("Could not load task assignments. Please try again.");
      setListRows([]);
    } finally {
      setLoading(false);
      setLoaded(true);
    }
  };

  useEffect(() => {
    if (selectedinstId !== 0) {
      fetchProjects();
    } else {
      setProjects([]);
    }
  }, [selectedinstId]);

  useEffect(() => {
    if (selectedinstId !== 0) {
      fetchAssignments();
    } else {
      setListRows([]);
    }
  }, [selectedinstId, filterProjectId]);

  const assignments = useMemo<AssignmentSummary[]>(() => {
    const map = new Map<string, AssignmentSummary>();
    listRows.forEach((r) => {
      const key = `${r.PROJECT_ID}-${r.MODULE_ID}-${r.TASK_ID}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          PROJECT_ID: r.PROJECT_ID,
          MODULE_ID: r.MODULE_ID,
          TASK_ID: r.TASK_ID,
          TASK_TITLE: r.TASK_TITLE,
          TASK_ASSIGNED_BY: r.TASK_ASSIGNED_BY,
          ASSIGNED_DATE: r.ASSIGNED_DATE,
          employees: [],
        });
      }
      map.get(key)!.employees.push({
        EMP_ID: r.STAFF_ID,
        TASK_STATUS: r.TASK_STATUS,
        COMPLETION_PERCENT: r.COMPLETION_PERCENT,
      });
    });
    return [...map.values()];
  }, [listRows]);

  const projectLabel = (id: number) =>
    projects.find((p) => p.project_id === id)?.project_name ?? String(id);
  const moduleLabel = (pid: number, mid: number) =>
    moduleNames[`${pid}-${mid}`] ?? String(mid);

  const shown = useMemo(() => {
    const s = search.trim().toLowerCase();
    if (!s) return assignments;
    return assignments.filter((a) =>
      [
        a.TASK_ID,
        projectLabel(a.PROJECT_ID),
        moduleLabel(a.PROJECT_ID, a.MODULE_ID),
        a.TASK_TITLE,
        a.TASK_ASSIGNED_BY,
        fmt(a.ASSIGNED_DATE),
        ...a.employees.map((e) => `${empLabel(e.EMP_ID)} ${statusLabel(e.TASK_STATUS)}`),
      ]
        .join(" ")
        .toLowerCase()
        .includes(s),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignments, search, projects, moduleNames, staffList]);

  const hasSearch = !!search.trim();

  // ---------- modal dropdowns ----------

  useEffect(() => {
    setModalModules([]);
    if (formProjectId === null) return;
    (async () => {
      setModalModules(await fetchModules(selectedinstId, formProjectId));
    })();
  }, [selectedinstId, formProjectId]);

  // --------- modal tasks ----------
  useEffect(() => {
    setModalTasks([]);
    if (formProjectId === null || formModuleId === null) return;
    let ignore = false;
    getTaskList({
      INST_ID: selectedinstId,
      DIV_ID: DEFAULT_DIV_ID,
      PROJECT_ID: formProjectId,
      MODULE_ID: formModuleId,
    }).then((data) => {
      if (!ignore) setModalTasks(data);
    });
    return () => {
      ignore = true;
    };
  }, [selectedinstId, formProjectId, formModuleId]);

  const selectTask = (task?: TaskResponse) => {
    setFormTaskId(task?.TASK_ID ?? null);
    setTaskTitle(task?.TASK_TITLE ?? "");
  };

  const isAssigned = (taskId: number) =>
    listRows.some(
      (r) => r.PROJECT_ID === formProjectId && r.MODULE_ID === formModuleId && r.TASK_ID === taskId,
    );

  // ---------- form helpers ----------

  const resetForm = () => {
    setEditingTaskId(null);
    setFormProjectId(null);
    setFormModuleId(null);
    setTaskTitle("");
    setEmpSuggestRow(null);
    setAssignedDate(today());
    setRows([newRow()]);
    setSubmitted(false);
    setFormTaskId(null);
    setIsTaskModalOpen(false);
  };

  const updateRow = (key: string, patch: Partial<Row>) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const errors = useMemo(() => {
    const e: Record<string, string> = {};
    if (formProjectId === null) e.project = "Select a project";
    if (formModuleId === null) e.module = "Select a module";
    //if (!taskTitle.trim()) e.task = "Task is required";
    if (editingTaskId === null && formTaskId === null) e.task = "Select a task";
    if (!assignedDate) e.date = "Assigned date is required";
    const ids = rows.map((r) => r.EMP_ID.trim().toLowerCase());
    if (rows.length === 0) e.employees = "Add at least one employee";
    else if (ids.some((id) => !id)) e.employees = "Select an employee from the list for every row";
    else if (new Set(ids).size !== ids.length) e.employees = "An employee can only appear once in an assignment";
    return e;
  }, [formProjectId, formModuleId, taskTitle, assignedDate, rows]);

  const err = (k: string) => (submitted ? errors[k] : undefined);

  const toDetails = (): TaskAssignmentDtItem[] =>
    rows.map((r) => ({ EMP_ID: r.EMP_ID.trim() }));

  const snapshot = () =>
    JSON.stringify([formProjectId, formModuleId, taskTitle, assignedDate, rows.map((r) => r.EMP_ID)]);

  const suggestEmployees = (text: string, selfKey: string) => {
    const term = text.trim().toLowerCase();
    if (!term) return [];
    const taken = new Set(
      rows
        .filter((x) => x.key !== selfKey && x.EMP_ID)
        .map((x) => x.EMP_ID.toLowerCase()),
    );
    return staffList
      .filter(
        (s) =>
          !taken.has((s.Staff_Id ?? "").toLowerCase()) &&
          (s.Staff_Name?.toLowerCase().includes(term) ||
            s.Staff_Id?.toLowerCase().includes(term)),
      )
      .slice(0, 8);
  };

  useEffect(() => {
    if (staffList.length === 0) return;
    setRows((prev) => {
      let changed = false;
      const next = prev.map((r) => {
        if (!r.EMP_ID || r.EMP_NAME) return r;
        const m = staffList.find((s) => s.Staff_Id === r.EMP_ID);
        if (!m) return r;
        changed = true;
        return {
          ...r,
          EMP_NAME: m.Staff_Name,
          EMP_TEXT: staffLabel(m.Staff_Name, m.Staff_Id),
        };
      });
      return changed ? next : prev;
    });
  }, [staffList, rows]);

  // ---------- actions ----------

  const handleOpenAdd = () => {
    resetForm();
    baseForm.current = JSON.stringify([null, null, "", today(), [""]]);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (a: AssignmentSummary) => {
    resetForm();
    const date = toDateInput(a.ASSIGNED_DATE) || today();
    baseForm.current = JSON.stringify([
      a.PROJECT_ID,
      a.MODULE_ID,
      a.TASK_TITLE,
      date,
      a.employees.map((e) => e.EMP_ID),
    ]);
    setEditingTaskId(a.TASK_ID);
    setFormProjectId(a.PROJECT_ID);
    setFormModuleId(a.MODULE_ID);
    setTaskTitle(a.TASK_TITLE);
    setAssignedDate(date);
    setRows(
      a.employees.map((emp) => ({
        key: String(++rowSeq),
        EMP_ID: emp.EMP_ID,
        persisted: true,
        EMP_TEXT: emp.EMP_ID,
        EMP_NAME: "",
      })),
    );
    setIsModalOpen(true);
  };

  const closeForm = () => {
    setIsModalOpen(false);
    resetForm();
  };

  const requestCloseForm = () => {
    if (saving) return;
    if (snapshot() !== baseForm.current) {
      setConfirm({
        title: "Discard changes?",
        message: "You have unsaved changes in this assignment. If you close now, they will be lost.",
        confirmLabel: "Discard",
        cancelLabel: "Keep editing",
        danger: true,
        onConfirm: closeForm,
      });
    } else {
      closeForm();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    setSubmitted(true);
    if (Object.keys(errors).length) {
      toast.error("Please fix the highlighted fields");
      return;
    }

    const staffId = sessionStorage.getItem("StaffId") || "";
    if (!staffId) {
      toast.error("User session not found. Please log in again.");
      return;
    }

    const keys = {
      INST_ID: selectedinstId,
      DIV_ID: DEFAULT_DIV_ID,
      PROJECT_ID: formProjectId as number,
      MODULE_ID: formModuleId as number,
    };

    setSaving(true);
    try {
      if (editingTaskId !== null) {
        const message = await updateTaskAssignment({
          ...keys,
          TASK_ID: editingTaskId,
          TASK_TITLE: taskTitle.trim(),
          ASSIGNED_DATE: assignedDate,
          Details: toDetails(),
          UPDATED_USER_ID: staffId,
        });
        toast.success(message);
      } else {
        const { message, taskId } = await insertTaskAssignment({
          ...keys,
          TASK_TITLE: taskTitle.trim(),
          TASK_ASSIGNED_BY: staffId,
          ASSIGNED_DATE: assignedDate,
          USER_ID: staffId,
          Details: toDetails(),
          TASK_ID: formTaskId as number,
        });
        toast.success(`${message} Task ID: ${taskId}`);
      }

      closeForm();
      await fetchAssignments();
    } catch (error: any) {
      toast.error(error.message || "An error occurred while saving.");
    } finally {
      setSaving(false);
    }
  };

  const askDelete = (a: AssignmentSummary) => {
    setConfirm({
      title: "Delete assignment?",
      message: `This will permanently delete task ${a.TASK_ID} ("${a.TASK_TITLE}") and all of its employees.`,
      confirmLabel: "Delete assignment",
      cancelLabel: "Cancel",
      danger: true,
      onConfirm: () => removeAssignment(a),
    });
  };

  const removeAssignment = async (a: AssignmentSummary) => {
    setSaving(true);
    try {
      const message = await deleteTaskAssignment({
        INST_ID: selectedinstId,
        DIV_ID: DEFAULT_DIV_ID,
        PROJECT_ID: a.PROJECT_ID,
        MODULE_ID: a.MODULE_ID,
        TASK_ID: a.TASK_ID,
      });
      toast.success(message);
      await fetchAssignments();
    } catch (error: any) {
      toast.error(error.message || "Failed to delete task.");
    } finally {
      setSaving(false);
    }
  };

  const handleOpenView = (a: AssignmentSummary, empId?: string) =>
    setHistoryView({ a, empId: empId ?? a.employees[0]?.EMP_ID ?? "" });

  const avgProgress = (a: AssignmentSummary) =>
    a.employees.length
      ? a.employees.reduce((s, e) => s + (Number(e.COMPLETION_PERCENT) || 0), 0) / a.employees.length
      : 0;

  // ---------- render ----------

  return (
    <>
      {saving && <Loader />}
      <div className="p-3 sm:p-4 lg:p-6 w-full mx-auto font-sans">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:flex-wrap lg:justify-between lg:items-center gap-3 mb-4">
          <h1 className="text-lg font-semibold text-slate-800">Task Assignment</h1>

          {/* Institution */}
          <div className="flex items-center gap-2 h-[41px] rounded-lg border border-gray-200 bg-white pl-3 sm:pl-4 pr-2 sm:pr-3 shadow-sm w-full lg:w-auto">
            <span className="text-sm text-gray-800 font-medium whitespace-nowrap">
              Institution
            </span>
            <span className="text-gray-200 hidden sm:inline">|</span>
            <div className="relative flex items-center flex-1 min-w-0">
              <select
                value={selectedinstId}
                onChange={handleInstitutionChange}
                className="appearance-none bg-transparent border-none text-sm text-gray-800 font-medium pr-6 py-0 focus:outline-none focus:ring-0 cursor-pointer w-full truncate"
              >
                <option value="0">Select Institution</option>
                {insts.map((p) => (
                  <option key={p.inst_id} value={p.inst_id}>
                    {p.comp_name_display}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                className="absolute right-0 text-gray-400 pointer-events-none"
              />
            </div>
          </div>
        </div>

        {/* Assignments */}
        <div className={cls.panel}>
          <div className={cls.panelHead}>
            <div className={cls.panelTitle}>Assignments</div>
            <button
              className={`${cls.btnPrimary} w-full sm:w-auto`}
              onClick={handleOpenAdd}
            >
              <Plus size={14} className="mr-[5px]" />
              Add Assignment
            </button>
          </div>

          <div className="p-3 sm:p-4">
            {/* toolbar */}
            <div className="mb-3.5 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3">
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <label htmlFor="as-project" className={`${cls.label} shrink-0`}>
                  Project
                </label>
                <select
                  id="as-project"
                  className={`${cls.filterSelect} w-full sm:w-auto`}
                  value={filterProjectId ?? ""}
                  onChange={(e) =>
                    setFilterProjectId(e.target.value === "" ? null : Number(e.target.value))
                  }
                >
                  <option value="">All Projects</option>
                  {projects.map((p) => (
                    <option key={p.project_id} value={p.project_id}>
                      {p.project_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <label htmlFor="as-search" className={`${cls.label} shrink-0`}>
                  Search
                </label>
                <input
                  id="as-search"
                  className={`${cls.input} !w-full sm:!w-[220px]`}
                  type="search"
                  placeholder="Search assignments"
                  aria-label="Search assignments"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <span className="text-sm text-gray-600 whitespace-nowrap sm:ml-auto">
                Total: <b className="text-slate-800">{shown.length}</b> task
                {shown.length === 1 ? "" : "s"}
              </span>
            </div>

            <div className="mb-2 hidden sm:block text-xs text-gray-500">
              Select an employee badge or View to see that employee's work history for the task.
            </div>

            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr>
                    {[
                      "S.No", "Project", "Module", "Task", "Assigned By",
                      "Assigned", "Employees", "Progress", "Action",
                    ].map((h, i) => (
                      <th key={i} className={cls.th}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {loading && (
                    <tr>
                      <td colSpan={10} className={`${cls.td} opacity-70`}>
                        Loading...
                      </td>
                    </tr>
                  )}
                  {!loading && loaded && shown.length === 0 && (
                    <tr>
                      <td colSpan={10} className={cls.td}>
                        {hasSearch ? (
                          <div className="flex flex-col items-center gap-2 py-2">
                            <span className="opacity-70">No assignments match your search.</span>
                            <button
                              className={`${cls.btnDetails} ${cls.btnSm}`}
                              onClick={() => setSearch("")}
                            >
                              Clear search
                            </button>
                          </div>
                        ) : (
                          <span className="opacity-70">
                            No task assignments found. Use Add Assignment to create one.
                          </span>
                        )}
                      </td>
                    </tr>
                  )}
                  {!loading &&
                    shown.map((a, i) => (
                      <tr key={a.key} className="hover:bg-[#fafbfc]">
                        <td className={cls.td}>{i + 1}</td>
                        <td className={cls.td}>{projectLabel(a.PROJECT_ID)}</td>
                        <td className={cls.td}>{moduleLabel(a.PROJECT_ID, a.MODULE_ID)}</td>
                        <td className={`${cls.td} min-w-[180px] max-w-[280px] break-words`}>
                          {a.TASK_TITLE || "-"}
                        </td>
                        <td className={cls.td}>{a.TASK_ASSIGNED_BY}</td>
                        <td className={`${cls.td} whitespace-nowrap`}>{fmt(a.ASSIGNED_DATE)}</td>
                        <td className={cls.td}>
                          <div className="flex flex-wrap justify-center gap-1.5">
                            {a.employees.map((emp) => (
                              <button
                                key={emp.EMP_ID}
                                type="button"
                                className={`${statusClass(emp.TASK_STATUS)} transition hover:-translate-y-0.5`}
                                onClick={() => handleOpenView(a, emp.EMP_ID)}
                                title={`${empLabel(emp.EMP_ID)} · View work history`}
                              >
                                {empLabel(emp.EMP_ID)} · {statusLabel(emp.TASK_STATUS)}
                              </button>
                            ))}
                          </div>
                        </td>
                        <td className={cls.td}>
                          <Progress value={avgProgress(a)} />
                        </td>
                        <td className={cls.td}>
                          <div className="flex justify-center gap-1">
                            <button
                              className={`${cls.btnPrimary} ${cls.btnSm}`}
                              title="Edit"
                              aria-label="Edit"
                              onClick={() => handleOpenEdit(a)}
                            >
                              <Pencil size={14} className="xl:mr-[5px]" />
                              <span className="hidden xl:inline">Edit</span>
                            </button>
                            <button
                              className={`${cls.btnDanger} ${cls.btnSm}`}
                              title="Delete"
                              aria-label="Delete"
                              onClick={() => askDelete(a)}
                            >
                              <Trash2 size={14} className="xl:mr-[5px]" />
                              <span className="hidden xl:inline">Delete</span>
                            </button>
                            <button
                              className={`${cls.btnSecondary} ${cls.btnSm}`}
                              title="View"
                              aria-label="View"
                              onClick={() => handleOpenView(a)}
                            >
                              <History size={14} className="xl:mr-[5px]" />
                              <span className="hidden xl:inline">View</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <ul className="md:hidden flex flex-col gap-2.5">
              {loading && (
                <li className="rounded-xl border border-[#e3e6ea] p-5 text-center text-sm opacity-70">
                  Loading...
                </li>
              )}
              {!loading && loaded && shown.length === 0 && (
                <li className="rounded-xl border border-[#e3e6ea] p-5 text-center text-sm">
                  {hasSearch ? (
                    <div className="flex flex-col items-center gap-2">
                      <span className="opacity-70">No assignments match your search.</span>
                      <button
                        className={`${cls.btnDetails} ${cls.btnSm}`}
                        onClick={() => setSearch("")}
                      >
                        Clear search
                      </button>
                    </div>
                  ) : (
                    <span className="opacity-70">
                      No task assignments found. Use Add Assignment to create one.
                    </span>
                  )}
                </li>
              )}
              {!loading &&
                shown.map((a) => (
                  <li
                    key={a.key}
                    className="rounded-xl border border-[#e3e6ea] bg-white p-3.5 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 truncate">
                          {projectLabel(a.PROJECT_ID)}{" "}
                          <span className="text-gray-300">/</span>{" "}
                          {moduleLabel(a.PROJECT_ID, a.MODULE_ID)}
                        </div>
                        <h3 className="mt-0.5 text-sm font-semibold text-slate-800 break-words">
                          {a.TASK_TITLE || "-"}
                        </h3>
                        <div className="mt-0.5 text-[11px] text-gray-500">
                          Task ID {a.TASK_ID}
                        </div>
                      </div>
                    </div>

                    <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                      <div>
                        <dt className="text-gray-500">Assigned By</dt>
                        <dd className="font-medium text-slate-700 truncate">
                          {a.TASK_ASSIGNED_BY}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-gray-500">Assigned</dt>
                        <dd className="font-medium text-slate-700 whitespace-nowrap">
                          {fmt(a.ASSIGNED_DATE)}
                        </dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="text-gray-500 mb-1">Progress</dt>
                        <dd>
                          <Progress value={avgProgress(a)} />
                        </dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="text-gray-500 mb-1">Employees</dt>
                        <dd className="flex flex-wrap gap-1.5">
                          {a.employees.map((emp) => (
                            <button
                              key={emp.EMP_ID}
                              type="button"
                              className={`${statusClass(emp.TASK_STATUS)} transition hover:-translate-y-0.5`}
                              onClick={() => handleOpenView(a, emp.EMP_ID)}
                            >
                              {empLabel(emp.EMP_ID)} · {statusLabel(emp.TASK_STATUS)}
                            </button>
                          ))}
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-3 grid grid-cols-3 gap-1.5 pt-2.5 border-t border-[#e3e6ea]">
                      <button
                        className={`${cls.btnPrimary} ${cls.btnSm} !h-[36px]`}
                        onClick={() => handleOpenEdit(a)}
                      >
                        <Pencil size={14} className="mr-1" />
                        Edit
                      </button>
                      <button
                        className={`${cls.btnDanger} ${cls.btnSm} !h-[36px]`}
                        onClick={() => askDelete(a)}
                      >
                        <Trash2 size={14} className="mr-1" />
                        Delete
                      </button>
                      <button
                        className={`${cls.btnSecondary} ${cls.btnSm} !h-[36px]`}
                        onClick={() => handleOpenView(a)}
                      >
                        <History size={14} className="mr-1" />
                        View
                      </button>
                    </div>
                  </li>
                ))}
            </ul>
          </div>
        </div>
      </div>

      {/* ───── Add / edit assignment modal ───── */}
      {isModalOpen && (
        <Modal
          title={editingTaskId !== null ? "Edit Assignment" : "Add New Assignment"}
          dismissOnBackdrop={false}
          onClose={requestCloseForm}
        >
          <form onSubmit={handleSubmit} noValidate>
            <div className={`${cls.field} mb-3`}>
              <label htmlFor="as-inst" className={cls.label}>Institution</label>
              <select id="as-inst" value={selectedinstId} className={cls.input} disabled onChange={() => undefined}>
                <option value="">Select Institution</option>
                {insts.map((p) => (
                  <option key={p.inst_id} value={p.inst_id}>
                    {p.comp_name_display}
                  </option>
                ))}
              </select>
            </div>

            <div className={cls.grid2}>
              <div className={cls.field}>
                <label htmlFor="as-form-project" className={cls.label}>Project *</label>
                <select
                  id="as-form-project"
                  value={formProjectId ?? ""}
                  onChange={(e) => {
                    setFormProjectId(Number(e.target.value) || null);
                    setFormModuleId(null);
                    selectTask();
                  }}
                  className={inputCls(err("project"))}
                  aria-invalid={!!err("project")}
                  disabled={editingTaskId !== null}
                >
                  <option value="">Select Project</option>
                  {projects.map((p) => (
                    <option key={p.project_id} value={p.project_id}>
                      {p.project_name}
                    </option>
                  ))}
                </select>
                <FieldError msg={err("project")} />
              </div>

              <div className={cls.field}>
                <label htmlFor="as-form-module" className={cls.label}>Module *</label>
                <select
                  id="as-form-module"
                  value={formModuleId ?? ""}
                  onChange={(e) => { setFormModuleId(Number(e.target.value) || null); selectTask(); }}
                  className={inputCls(err("module"))}
                  aria-invalid={!!err("module")}
                  disabled={editingTaskId !== null || formProjectId === null}
                >
                  <option value="">
                    {formProjectId === null ? "Select a project first" : "Select Module"}
                  </option>
                  {modalModules.map((m) => (
                    <option key={m.MODULE_ID} value={m.MODULE_ID}>
                      {m.MODULE_NAME}
                    </option>
                  ))}
                </select>
                <FieldError msg={err("module")} />
              </div>
            </div>

            {/* <div className={`${cls.field} mb-3`}>
              <label htmlFor="as-task" className={cls.label}>Task *</label>
              <textarea
                id="as-task"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                maxLength={500}
                rows={3}
                placeholder="Enter the task details"
                aria-invalid={!!err("task")}
                className={`${cls.textarea}${err("task") ? " !border-red-500" : ""}`}
              />
              <div className="flex items-start justify-between gap-2">
                <FieldError msg={err("task")} />
                <span className="ml-auto text-xs tabular-nums text-gray-400">{taskTitle.length}/500</span>
              </div>
            </div> */}

            <div className={`${cls.field} mb-3`}>
              <label htmlFor="as-task" className={cls.label}>Task *</label>
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  id="as-task"
                  value={(editingTaskId ?? formTaskId) ?? ""}
                  onChange={(e) =>
                    selectTask(modalTasks.find((t) => t.TASK_ID === Number(e.target.value)))
                  }
                  className={`${inputCls(err("task"))} flex-1 min-w-0`}
                  aria-invalid={!!err("task")}
                  disabled={editingTaskId !== null || formModuleId === null}
                >
                  {editingTaskId !== null ? (
                    <option value={editingTaskId}>{taskTitle}</option>
                  ) : (
                    <>
                      <option value="">
                        {formModuleId === null ? "Select a module first" : "Select Task"}
                      </option>
                      {modalTasks.map((t) => (
                        <option key={t.TASK_ID} value={t.TASK_ID} disabled={isAssigned(t.TASK_ID)}>
                          {t.TASK_TITLE}
                          {isAssigned(t.TASK_ID) ? " (already assigned)" : ""}
                        </option>
                      ))}
                    </>
                  )}
                </select>
                {editingTaskId === null && (
                  <button
                    type="button"
                    className={`${cls.btnDetails} ${cls.btnSm}`}
                    disabled={formModuleId === null}
                    onClick={() => setIsTaskModalOpen(true)}
                  >
                    <Plus size={14} className="mr-[5px]" />
                    Add Task
                  </button>
                )}
              </div>
              <FieldError msg={err("task")} />
            </div>

            <div className={`${cls.field} mb-3`}>
              <label htmlFor="as-date" className={cls.label}>Assigned Date *</label>
              <input
                id="as-date"
                type="date"
                value={assignedDate}
                onChange={(e) => setAssignedDate(e.target.value)}
                className={inputCls(err("date"))}
                aria-invalid={!!err("date")}
              />
              <FieldError msg={err("date")} />
            </div>

            {/* Employees */}
            <div className="mb-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <span className={cls.label}>Employees *</span>
                <button
                  type="button"
                  onClick={() => setRows((prev) => [...prev, newRow()])}
                  className={`${cls.btnDetails} ${cls.btnSm} w-full sm:w-auto`}
                >
                  <Plus size={14} className="mr-[5px]" />
                  Add Employee
                </button>
              </div>

              {/* Desktop: table */}
              <div className="mt-2 rounded-lg border border-[#e3e6ea] hidden sm:block">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr>
                      <th className={`${cls.th} !text-left`}>Employee</th>
                      <th className={cls.th}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.key}>
                        <td className={`${cls.td} !text-left`}>
                          <div className="relative">
                            <input
                              type="text"
                              aria-label="Employee"
                              placeholder="Type employee name"
                              autoComplete="off"
                              value={r.EMP_TEXT}
                              disabled={r.persisted}
                              onChange={(e) => {
                                updateRow(r.key, {
                                  EMP_TEXT: e.target.value,
                                  EMP_ID: "",
                                  EMP_NAME: "",
                                });
                                setEmpSuggestRow(r.key);
                              }}
                              onFocus={() => setEmpSuggestRow(r.key)}
                              onBlur={() => setEmpSuggestRow(null)}
                              className={inputCls(submitted && !r.EMP_ID ? "x" : undefined)}
                            />
                            {empSuggestRow === r.key &&
                              !r.persisted &&
                              r.EMP_TEXT.trim() !== "" && (
                                <ul className="absolute z-20 mt-1 w-full min-w-[240px] max-h-60 overflow-y-auto rounded-md border border-gray-200 bg-white text-left shadow-lg">
                                  {suggestEmployees(r.EMP_TEXT, r.key).length === 0 ? (
                                    <li className="px-3 py-2 text-sm text-gray-500">
                                      No matching employee
                                    </li>
                                  ) : (
                                    suggestEmployees(r.EMP_TEXT, r.key).map((s) => (
                                      <li
                                        key={s.Staff_Id}
                                        onMouseDown={(e) => {
                                          e.preventDefault();
                                          updateRow(r.key, {
                                            EMP_ID: s.Staff_Id,
                                            EMP_TEXT: staffLabel(s.Staff_Name, s.Staff_Id),
                                            EMP_NAME: s.Staff_Name,
                                          });
                                          setEmpSuggestRow(null);
                                        }}
                                        className="cursor-pointer px-3 py-2 text-sm hover:bg-[#e6f1fe]"
                                      >
                                        <span className="font-medium text-gray-900">
                                          {s.Staff_Name}({s.Staff_Id})
                                        </span>
                                        {s.DESIG_NAME && (
                                          <span className="ml-2 text-xs text-gray-500">
                                            {s.DESIG_NAME}
                                          </span>
                                        )}
                                      </li>
                                    ))
                                  )}
                                </ul>
                              )}
                          </div>
                        </td>
                        <td className={`${cls.td} whitespace-nowrap`}>
                          <button
                            type="button"
                            onClick={() => setRows((prev) => prev.filter((x) => x.key !== r.key))}
                            disabled={rows.length === 1}
                            className={`${cls.btnDanger} ${cls.btnSm}`}
                            aria-label="Remove employee"
                          >
                            <Trash2 size={14} className="mr-[5px]" />
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile: stacked cards */}
              <ul className="mt-2 flex flex-col gap-2 sm:hidden">
                {rows.map((r, i) => (
                  <li
                    key={r.key}
                    className="rounded-xl border border-[#e3e6ea] bg-white p-3"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                        Employee {i + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => setRows((prev) => prev.filter((x) => x.key !== r.key))}
                        disabled={rows.length === 1}
                        className={`${cls.btnDanger} ${cls.btnSm} !h-[30px]`}
                        aria-label="Remove employee"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type="text"
                        aria-label="Employee"
                        placeholder="Type employee name"
                        autoComplete="off"
                        value={r.EMP_TEXT}
                        disabled={r.persisted}
                        onChange={(e) => {
                          updateRow(r.key, {
                            EMP_TEXT: e.target.value,
                            EMP_ID: "",
                            EMP_NAME: "",
                          });
                          setEmpSuggestRow(r.key);
                        }}
                        onFocus={() => setEmpSuggestRow(r.key)}
                        onBlur={() => setEmpSuggestRow(null)}
                        className={inputCls(submitted && !r.EMP_ID ? "x" : undefined)}
                      />
                      {empSuggestRow === r.key &&
                        !r.persisted &&
                        r.EMP_TEXT.trim() !== "" && (
                          <ul className="absolute z-20 mt-1 w-full max-h-60 overflow-y-auto rounded-md border border-gray-200 bg-white shadow-lg">
                            {suggestEmployees(r.EMP_TEXT, r.key).length === 0 ? (
                              <li className="px-3 py-2 text-sm text-gray-500">
                                No matching employee
                              </li>
                            ) : (
                              suggestEmployees(r.EMP_TEXT, r.key).map((s) => (
                                <li
                                  key={s.Staff_Id}
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    updateRow(r.key, {
                                      EMP_ID: s.Staff_Id,
                                      EMP_TEXT: staffLabel(s.Staff_Name, s.Staff_Id),
                                      EMP_NAME: s.Staff_Name,
                                    });
                                    setEmpSuggestRow(null);
                                  }}
                                  className="cursor-pointer px-3 py-2 text-sm hover:bg-[#e6f1fe]"
                                >
                                  <span className="font-medium text-gray-900">
                                    {s.Staff_Name}({s.Staff_Id})
                                  </span>
                                  {s.DESIG_NAME && (
                                    <span className="ml-2 text-xs text-gray-500">
                                      {s.DESIG_NAME}
                                    </span>
                                  )}
                                </li>
                              ))
                            )}
                          </ul>
                        )}
                    </div>
                  </li>
                ))}
              </ul>

              <FieldError msg={err("employees")} />
            </div>

            <div className={`${cls.modalActions} border-t border-[#e3e6ea] pt-3`}>
              <button type="button" className={cls.btnCancel} onClick={requestCloseForm} disabled={saving}>
                Cancel
              </button>
              <button type="submit" className={cls.btnPrimary} disabled={saving}>
                {saving ? "Saving..." : editingTaskId !== null ? "Update Assignment" : "Save Assignment"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {isTaskModalOpen && formProjectId !== null && formModuleId !== null && (
        <TaskModal
          instId={selectedinstId}
          divId={DEFAULT_DIV_ID}
          projectId={formProjectId}
          moduleId={formModuleId}
          projectName={projectLabel(formProjectId)}
          moduleName={
            modalModules.find((m) => m.MODULE_ID === formModuleId)?.MODULE_NAME ?? String(formModuleId)
          }
          existingTasks={modalTasks}
          onClose={() => setIsTaskModalOpen(false)}
          onAdded={(tasks, added) => {
            setModalTasks(tasks);
            if (added) selectTask(added);
            setIsTaskModalOpen(false);
          }}
        />
      )}

      {/* Work history modal */}
      {historyView && (
        <WorkHistoryModal
          instId={selectedinstId}
          divId={DEFAULT_DIV_ID}
          projectId={historyView.a.PROJECT_ID}
          moduleId={historyView.a.MODULE_ID}
          taskId={historyView.a.TASK_ID}
          taskTitle={historyView.a.TASK_TITLE}
          projectName={projectLabel(historyView.a.PROJECT_ID)}
          moduleName={moduleLabel(historyView.a.PROJECT_ID, historyView.a.MODULE_ID)}
          employees={historyView.a.employees.map((e) => ({
            EMP_ID: e.EMP_ID,
            TASK_STATUS: e.TASK_STATUS,
            COMPLETION_PERCENT: e.COMPLETION_PERCENT,
          }))}
          initialEmpId={historyView.empId}
          empLabel={empLabel}
          onClose={() => setHistoryView(null)}
        />
      )}

      {/* Confirm modal */}
      {confirm && (
        <Modal size="sm" elevated title={confirm.title} onClose={() => setConfirm(null)}>
          <p className="mb-4 text-sm text-gray-700">{confirm.message}</p>
          <div className={cls.modalActions}>
            <button className={cls.btnCancel} onClick={() => setConfirm(null)}>
              {confirm.cancelLabel ?? "Cancel"}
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

export default TaskAssignment;