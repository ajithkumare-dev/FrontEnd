import React, { useState, useEffect, useMemo, useRef } from "react";
import { useLocation } from "react-router-dom";
import { ChevronDown, Pencil, Plus, Trash2, Search, X } from "lucide-react";
import { toast } from "react-toastify";
import CommonDataTable, { type ColumnDef } from "../../components/Table/CommonDataTable";
import { exportCopy, exportCSV, exportExcel, exportPDF } from "../../utils/exportUtils";
import { fetchProjectList, type ProjectItem } from "../../api/ProjectApiService";
import {
  getTaskList,
  insertTask,
  updateTask,
  deleteTask,
  type TaskResponse,
  type TaskPriority,
} from "../../api/TaskApiServices";
import { getPrjmodule } from "../../api/ModuleApiService";
import { fetchInstitutionList, type InstitutionData } from "../../api/loginApiServices";
import { fetchMappingStaff } from "../../api/DomainTaskMappingApiService";
import { type StaffDetailsRow } from "../../api/TransactionApiService";

// ─── Shared look & feel and Modal (same as Project page) ───

const btnBase =
  "inline-flex items-center justify-center h-[34px] min-w-[120px] px-3.5 rounded-md text-sm font-medium whitespace-nowrap " +
  "transition-all duration-200 hover:-translate-y-0.5 active:scale-95 " +
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-[#24a7f8] " +
  "disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0";

const cls = {
  btnPrimary: `${btnBase} bg-[#24a7f8] text-white border border-[#24a7f8]`,
  btnCancel: `${btnBase} bg-[#858a94] text-white border border-gray-500 hover:bg-gray-100 hover:text-gray-500`,
  btnDanger: `${btnBase} bg-white text-red-500 border border-red-500 hover:bg-red-500 hover:text-white`,
  btnDangerSolid: `${btnBase} bg-red-500 text-white border border-red-500 hover:bg-red-600`,
  btnOutline: `${btnBase} bg-white text-slate-700 border border-gray-300 hover:bg-gray-50`,
  btnSm: "!min-w-0 !h-[35px] !px-2 !text-xs",
  label: "block text-sm font-semibold text-gray-700",
  input:
    "w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-sm text-gray-800 " +
    "focus:outline-none focus:border-[#24a7f8] focus:ring-1 focus:ring-[#24a7f8] disabled:bg-gray-100 disabled:cursor-not-allowed",
  field: "flex flex-col gap-1",
  grid2: "grid grid-cols-1 sm:grid-cols-2 gap-3",
  panel: "bg-white rounded-[14px] shadow-[0_10px_25px_rgba(0,0,0,0.08)] mt-2.5",
  panelHead: "flex flex-wrap gap-3 justify-between items-center px-4 py-3.5 border-b border-[#e3e6ea]",
  panelTitle: "text-[15px] font-semibold text-slate-700",
  menu: "absolute right-0 top-full z-20 mt-1 w-32 overflow-hidden rounded-md border border-gray-200 bg-white py-1 shadow-lg",
  menuItem: "block w-full px-3 py-1.5 text-left text-sm text-slate-700 hover:bg-gray-100",
  control:
    "h-[34px] rounded-md border border-gray-300 bg-white px-2.5 text-sm text-slate-700 focus:outline-none focus:border-[#24a7f8] focus:ring-1 focus:ring-[#24a7f8]",
  // styles the <table> rendered inside CommonDataTable
  table:
    "pb-1 [&_table]:border-collapse [&_table]:text-sm [&_th]:bg-[#e3f0ff] [&_th]:px-2.5 [&_th]:py-2.5 [&_th]:font-semibold [&_th]:text-slate-700 " +
    "[&_td]:px-2.5 [&_td]:py-2 [&_td]:align-middle [&_th]:border [&_td]:border [&_th]:border-[#e3e6ea] [&_td]:border-[#e3e6ea] [&_tbody_tr:hover]:bg-[#fafbfc]",
  modalActions:
    "flex flex-wrap items-center justify-end gap-2 flex-col-reverse sm:flex-row [&>button]:max-sm:w-full",
};

// const badgeBase =
//   "inline-flex items-center justify-center min-w-[95px] px-3 py-1.5 rounded-full text-[13px] font-semibold border";
// const badge = {
//   green: `${badgeBase} bg-[#e8f7ee] text-[#166534] border-[#b7e4c7]`,
//   yellow: `${badgeBase} bg-[#fff7d6] text-[#9a6700] border-[#f3d98b]`,
//   red: `${badgeBase} bg-[#fdecec] text-[#b42318] border-[#f5b5b0]`,
//   gray: `${badgeBase} bg-gray-100 text-gray-700 border-gray-300`,
// };

const badgeBase = "text-[13px] font-semibold";
const badge = {
  green: `${badgeBase} text-[#166534]`,
  yellow: `${badgeBase} text-[#9a6700]`,
  gray: `${badgeBase} text-gray-700`,
  red: `${badgeBase} text-[#b42318]`,
};

const modalStack: object[] = [];

const Modal: React.FC<{
  title: string;
  onClose: () => void;
  small?: boolean;
  elevated?: boolean;
  dismissOnBackdrop?: boolean;
  children: React.ReactNode;
}> = ({ title, onClose, small, elevated, dismissOnBackdrop = true, children }) => {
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
      className={`fixed inset-0 ${elevated ? "z-[9001]" : "z-[9000]"} flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-[3px] p-0 sm:p-4`}
      onClick={dismissOnBackdrop ? onClose : undefined}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`flex w-full ${small ? "max-w-[420px]" : "max-w-[600px]"} max-h-[95vh] sm:max-h-[92vh] flex-col overflow-hidden bg-white rounded-t-2xl sm:rounded-2xl border border-gray-100 shadow-[0_20px_60px_rgba(0,0,0,0.2)] outline-none`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#e3e6ea] px-4 py-3.5 sm:px-5 sm:py-4">
          <h2 className="text-base sm:text-lg font-semibold leading-snug text-slate-800">{title}</h2>
          <button
            type="button"
            className="-mr-1.5 -mt-1 shrink-0 rounded-md p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#24a7f8]"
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

// ─── Task page ───

const CURRENT_USER_ID = sessionStorage.getItem("StaffId") ?? "";
const DEFAULT_DIV_ID = 1;

interface ModuleOption {
  MODULE_ID: number;
  MODULE_NAME: string;
}

const emptyForm = (instId: number) => ({
  INST_ID: instId,
  DIV_ID: DEFAULT_DIV_ID,
  PROJECT_ID: 0,
  MODULE_ID: 0,
  TASK_ID: 0,
  TASK_TITLE: "",
  TASK_DESCRIPTION: "",
  PRIORITY: "Medium" as TaskPriority,
  APPROVER_BY: "",
  DEADLINE_DATE: "",
});

const toDateOnly = (value?: string | null) => (value ? value.slice(0, 10) : "");
const fmtDate = (value?: string | null) =>
  value ? value.slice(0, 10).split("-").reverse().join("-") : "-";

const PRIORITY_RANK: Record<string, number> = { Low: 1, Medium: 2, High: 3 };

// Accepts a plain array or an envelope such as { Records: [...] } / { data: [...] }.
const toArray = (res: any): any[] => {
  if (Array.isArray(res)) return res;
  const inner = res?.Records ?? res?.records ?? res?.data ?? res?.Data;
  return Array.isArray(inner) ? inner : [];
};

// Never throws, so a failed call only leaves "Module <id>" instead of a name.
const fetchModules = async (instId: number, projectId: number): Promise<ModuleOption[]> => {
  try {
    const res = await getPrjmodule({ INST_ID: instId, DIV_ID: DEFAULT_DIV_ID, PROJECT_ID: projectId });
    return toArray(res).map((m: any) => ({
      MODULE_ID: Number(m.MODULE_ID),
      MODULE_NAME: m.MODULE_NAME ?? m.MODULE_DESC ?? String(m.MODULE_ID),
    }));
  } catch (error) {
    console.error("getPrjModules failed", error);
    return [];
  }
};

const priorityBadge = (priority: string) => {
  const tone =
    priority === "High" ? badge.red : priority === "Medium" ? badge.yellow : priority === "Low" ? badge.green : badge.gray;
  return <span className={tone}>{priority}</span>;
};

// Toolbar dropdown in the same style as the Project page
const FilterSelect: React.FC<{
  label: string;
  value: number | string;
  onChange: (value: string) => void;
  children: React.ReactNode;
}> = ({ label, value, onChange, children }) => (
  <div className="flex items-center gap-2 w-full sm:w-auto h-[38px] rounded-md border border-gray-300 bg-white px-2.5 sm:pl-3 sm:pr-2">
    <span className="text-sm text-slate-700 font-semibold whitespace-nowrap shrink-0">{label}</span>
    <span className="text-gray-300 hidden sm:inline">|</span>
    <div className="relative flex items-center flex-1 min-w-0">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="appearance-none bg-transparent border-none text-sm text-slate-700 font-medium pr-6 py-0 focus:outline-none focus:ring-0 cursor-pointer w-full truncate"
      >
        {children}
      </select>
      <ChevronDown size={14} className="absolute right-0 text-gray-400 pointer-events-none" />
    </div>
  </div>
);

const Tasks: React.FC = () => {
  const [insts, setInsts] = useState<InstitutionData[]>([]);
  const [selectedinstId, setSelectedinstId] = useState(() => {
    const saved = sessionStorage.getItem("inst_id");
    return saved ? Number(saved) : 1;
  });
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [tasks, setTasks] = useState<TaskResponse[]>([]);
  const [filterProjectId, setFilterProjectId] = useState(0); // 0 = all projects
  const [priorityFilter, setPriorityFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskResponse | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<TaskResponse | null>(null);
  const [moduleNames, setModuleNames] = useState<Record<string, string>>({});
  const [modalModules, setModalModules] = useState<ModuleOption[]>([]);
  const [formData, setFormData] = useState(emptyForm(selectedinstId));
  const [staffList, setStaffList] = useState<StaffDetailsRow[]>([]);
  const [approverTerm, setApproverTerm] = useState("");
  
  // table
  const [tableSearch, setTableSearch] = useState("");
  const [entriesPerPage, setEntriesPerPage] = useState(25);
  const [currentPage, setCurrentPage] = useState(1);
  const [sortConfig, setSortConfig] = useState<{
    key: string | null;
    direction: "asc" | "desc";
  }>({ key: null, direction: "asc" });
  const [expandedRows, setExpandedRows] = useState(new Set<number>());

  // export
  const [showExport, setShowExport] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);

  const location = useLocation();
  const path = location.pathname.replace("/", "");

  const getProjectName = (projectId: number) =>
    projects.find((p) => p.project_id === projectId)?.project_name ?? `Project ${projectId}`;
  const getModuleName = (projectId: number, moduleId: number) =>
    moduleNames[`${projectId}-${moduleId}`] ?? `Module ${moduleId}`;

  // ─── Loaders ───

  const loadInstitutions = async () => {
    try {
      const response = await fetchInstitutionList(path, 0);
      if (response.status === 200 && response.data.length > 0) {
        setInsts(response.data);
        if (sessionStorage.getItem("inst_id") == null) {
          const firstInstId = parseInt(response.data[0].inst_id);
          setSelectedinstId(firstInstId);
          sessionStorage.setItem("inst_id", String(firstInstId));
        }
      } else {
        setInsts([]);
      }
    } catch (error) {
      console.error("Failed to load institutions:", error);
      setInsts([]);
    }
  };

  const fetchProjects = async (instId: number) => {
    try {
      setProjects(await fetchProjectList({ inst_id: instId, div_id: DEFAULT_DIV_ID }));
    } catch (error) {
      console.error("Failed to fetch domains:", error);
      setProjects([]);
    }
  };

  // One module call per distinct project shown in the grid
  const resolveModuleNames = async (data: TaskResponse[]) => {
    const projectIds = [...new Set(data.map((t) => t.PROJECT_ID))];
    const results = await Promise.all(
      projectIds.map(async (pid) => ({ pid, list: await fetchModules(selectedinstId, pid) })),
    );
    setModuleNames((prev) => {
      const next = { ...prev };
      results.forEach(({ pid, list }) =>
        list.forEach((m) => (next[`${pid}-${m.MODULE_ID}`] = m.MODULE_NAME)),
      );
      return next;
    });
  };

  const fetchTasks = async () => {
    setLoading(true);
    try {
      const data = await getTaskList({
        INST_ID: selectedinstId,
        DIV_ID: DEFAULT_DIV_ID,
        PROJECT_ID: filterProjectId > 0 ? filterProjectId : undefined,
      });
      setTasks(data);
      resolveModuleNames(data);
    } catch (error) {
      console.error("Failed to fetch tasks", error);
      setTasks([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInstitutions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedinstId !== 0) fetchProjects(selectedinstId);
    else setProjects([]);
  }, [selectedinstId]);

  useEffect(() => {
    if (selectedinstId !== 0) fetchTasks();
    else setTasks([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedinstId, filterProjectId]);

  // Modal module dropdown follows the form's project
  useEffect(() => {
    setModalModules([]);
    if (!formData.PROJECT_ID) return;
    fetchModules(selectedinstId, formData.PROJECT_ID).then(setModalModules);
  }, [selectedinstId, formData.PROJECT_ID]);

  const handleInstitutionChange = (value: string) => {
    const instId = Number(value);
    setSelectedinstId(instId);
    setFilterProjectId(0);
    sessionStorage.setItem("inst_id", String(instId));
  };

  useEffect(() => {
    setStaffList([]);
    if (!selectedinstId) return;
    let ignore = false;
    fetchMappingStaff({ INST_ID: selectedinstId, DIV_ID: DEFAULT_DIV_ID })
      .then((data) => { if (!ignore) setStaffList(data); })
      .catch(() => toast.error("Could not load employees"));
    return () => { ignore = true; };
  }, [selectedinstId]);

  const approver = staffList.find((s) => s.Staff_Id === formData.APPROVER_BY);
  const approverMatches = staffList.filter((s) =>
    `${s.Staff_Name} ${s.Staff_Id} ${s.DESIG_NAME ?? ""}`
      .toLowerCase()
      .includes(approverTerm.trim().toLowerCase()),
  );

  // ─── Search / Sort / Pagination ───

  const filteredTasks = useMemo(() => {
    const search = tableSearch.trim().toLowerCase();
    return tasks.filter(
      (t) =>
        (!priorityFilter || t.PRIORITY === priorityFilter) &&
        (!search ||
          [
            t.TASK_ID,
            t.TASK_TITLE,
            t.TASK_DESCRIPTION,
            t.APPROVER_BY,
            t.PRIORITY,
            getProjectName(t.PROJECT_ID),
            getModuleName(t.PROJECT_ID, t.MODULE_ID),
            fmtDate(t.DEADLINE_DATE),
          ]
            .join(" ")
            .toLowerCase()
            .includes(search)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, tableSearch, priorityFilter, projects, moduleNames]);

  const sortedTasks = useMemo(() => {
    const key = sortConfig.key;
    if (!key) return filteredTasks;

    const direction = sortConfig.direction === "asc" ? 1 : -1;
    const value = (t: TaskResponse): string | number => {
      switch (key) {
        case "TASK_ID":
          return t.TASK_ID;
        case "PROJECT_ID":
          return getProjectName(t.PROJECT_ID);
        case "MODULE_ID":
          return getModuleName(t.PROJECT_ID, t.MODULE_ID);
        case "PRIORITY":
          return PRIORITY_RANK[t.PRIORITY] ?? 0;
        case "DEADLINE_DATE":
          return toDateOnly(t.DEADLINE_DATE);
        default:
          return String((t as any)[key] ?? "");
      }
    };

    return [...filteredTasks].sort((a, b) => {
      const va = value(a);
      const vb = value(b);
      if (typeof va === "number" && typeof vb === "number") return (va - vb) * direction;
      return String(va).localeCompare(String(vb), undefined, { numeric: true }) * direction;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredTasks, sortConfig, projects, moduleNames]);

  const totalEntries = sortedTasks.length;
  const totalPages = Math.ceil(totalEntries / entriesPerPage) || 1;
  const page = Math.min(currentPage, totalPages); // stays valid after a delete
  const startIndex = (page - 1) * entriesPerPage;
  const endIndex = startIndex + entriesPerPage;
  const paginatedTasks = sortedTasks.slice(startIndex, endIndex);

  useEffect(() => {
    setCurrentPage(1);
  }, [tableSearch, entriesPerPage, selectedinstId, filterProjectId, priorityFilter]);

  // expanded rows are tracked by index, so close them when the rows change
  useEffect(() => {
    setExpandedRows(new Set());
  }, [tasks, tableSearch, priorityFilter, entriesPerPage, currentPage, sortConfig]);

  const handleSort = (key: string) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
  };

  const toggleRow = (index: number) => {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      next.has(index) ? next.delete(index) : next.add(index);
      return next;
    });
  };

  // ─── Export ───

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(event.target as Node)) {
        setShowExport(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // all filtered + sorted rows, not only the current page
  const exportData = sortedTasks.map((t) => ({
    ID: t.TASK_ID,
    Project: getProjectName(t.PROJECT_ID),
    Module: getModuleName(t.PROJECT_ID, t.MODULE_ID),
    Title: t.TASK_TITLE,
    Description: t.TASK_DESCRIPTION || "-",
    Priority: t.PRIORITY,
    Approver: t.APPROVER_BY || "-",
    Deadline: fmtDate(t.DEADLINE_DATE),
  }));

  const runExport = async (type: "copy" | "excel" | "csv" | "pdf") => {
    setShowExport(false);
    if (exportData.length === 0) return toast.warning("No data to export");

    try {
      if (type === "copy") {
        await exportCopy(exportData);
        toast.success("Copied to clipboard");
      } else if (type === "excel") exportExcel(exportData, "tasks.xlsx");
      else if (type === "csv") exportCSV(exportData, "tasks.csv");
      else exportPDF(exportData, "tasks.pdf", "Tasks");
    } catch (error) {
      console.error("Export failed:", error);
      toast.error("Export failed");
    }
  };

  // ─── Add / Edit ───

  const handleOpenAdd = () => {
    const nextId = tasks.reduce((max, t) => Math.max(max, t.TASK_ID), 0) + 1;
    setFormData({ ...emptyForm(selectedinstId), PROJECT_ID: filterProjectId, TASK_ID: nextId });
    setEditingTask(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (task: TaskResponse) => {
    setEditingTask(task);
    setFormData({
      INST_ID: selectedinstId,
      DIV_ID: task.DIV_ID,
      PROJECT_ID: task.PROJECT_ID,
      MODULE_ID: task.MODULE_ID,
      TASK_ID: task.TASK_ID,
      TASK_TITLE: task.TASK_TITLE,
      TASK_DESCRIPTION: task.TASK_DESCRIPTION || "",
      PRIORITY: task.PRIORITY,
      APPROVER_BY: task.APPROVER_BY,
      DEADLINE_DATE: toDateOnly(task.DEADLINE_DATE),
    });
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingTask(null);
    setFormData(emptyForm(selectedinstId));
    setApproverTerm("");
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: ["PROJECT_ID", "MODULE_ID", "TASK_ID"].includes(name) ? Number(value) : value,
      ...(name === "PROJECT_ID" ? { MODULE_ID: 0 } : {}),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.PROJECT_ID) return toast.error("Domain is required");
    if (formData.MODULE_ID <= 0) return toast.error("Job is required");
    if (formData.TASK_ID <= 0) return toast.error("Task ID is required");
    if (!formData.TASK_TITLE.trim()) return toast.error("Task title is required");
    if (!formData.APPROVER_BY.trim()) return toast.error("Approver is required");
    if (!formData.DEADLINE_DATE) return toast.error("Deadline is required");

    const description = formData.TASK_DESCRIPTION.trim();
    const payload = {
      ...formData,
      TASK_TITLE: formData.TASK_TITLE.trim(),
      TASK_DESCRIPTION: description || undefined,
      APPROVER_BY: formData.APPROVER_BY.trim(),
    };

    setSaving(true);
    try {
      if (editingTask) {
        await updateTask({
          ...payload,
          // Emptying a description that had text means "set to NULL"
          ClearDescription: !description && !!editingTask.TASK_DESCRIPTION,
          UPDATED_USER_ID: CURRENT_USER_ID,
        });
        toast.success("Task updated successfully.");
      } else {
        await insertTask({ ...payload, INST_ID: selectedinstId, USER_ID: CURRENT_USER_ID });
        toast.success("Task added successfully.");
      }
      handleCloseModal();
      fetchTasks();
    } catch (error: any) {
      toast.error(error.message || "An error occurred while saving.");
    } finally {
      setSaving(false);
    }
  };

  // Hard delete (ActprdTask removes the row)
  const handleDelete = async (task: TaskResponse) => {
    setTaskToDelete(null);
    setSaving(true);
    try {
      await deleteTask({
        INST_ID: task.INST_ID,
        DIV_ID: task.DIV_ID,
        PROJECT_ID: task.PROJECT_ID,
        MODULE_ID: task.MODULE_ID,
        TASK_ID: task.TASK_ID,
      });
      toast.success("Task deleted successfully.");
      fetchTasks();
    } catch (error: any) {
      toast.error(error.message || "Failed to delete task.");
    } finally {
      setSaving(false);
    }
  };

  // ─── Table columns ───

  const today = new Date().toLocaleDateString("en-CA"); // local yyyy-mm-dd
  const deadlineClass = (value?: string) =>
    value && toDateOnly(value) < today ? "text-red-600 font-semibold" : "";

  const taskCols: ColumnDef<TaskResponse>[] = [
     { label: "Task ID", key: "TASK_ID", sortable: true, priority: 1 },
     {
      label: "Domain",
      key: "PROJECT_ID",
      sortable: true,
      priority: 4,
      render: (t) => <span className="font-semibold text-slate-800">{getProjectName(t.PROJECT_ID)}</span>,
    },
    {
      label: "Job",
      key: "MODULE_ID",
      sortable: true,
      priority: 7,
      render: (t) => getModuleName(t.PROJECT_ID, t.MODULE_ID),
    },
    {
      label: "Title",
      key: "TASK_TITLE",
      sortable: true,
      priority: 2,
      align: "left",
      render: (t) => (
        <div className="max-w-[260px]">
          <div className="font-semibold text-slate-800 truncate" title={t.TASK_TITLE}>
            {t.TASK_TITLE}
          </div>
          <div className="text-gray-500 truncate" title={t.TASK_DESCRIPTION || ""}>
            {t.TASK_DESCRIPTION || "-"}
          </div>
        </div>
      ),
    },
    { label: "Priority", key: "PRIORITY", sortable: true, priority: 3, render: (t) => priorityBadge(t.PRIORITY) },
    
    {
      label: "Deadline",
      key: "DEADLINE_DATE",
      sortable: true,
      priority: 5,
      render: (t) => (
        <span className={`whitespace-nowrap ${deadlineClass(t.DEADLINE_DATE)}`}>{fmtDate(t.DEADLINE_DATE)}</span>
      ),
    },
    { label: "Approver", key: "APPROVER_BY", sortable: true, priority: 8, render: (t) => t.APPROVER_BY || "-" },
    {
      label: "Actions",
      key: "action",
      sortable: false,
      priority: 9,
      align: "center",
      render: (t) => (
        <div className="flex justify-center gap-1.5">
          <button
            type="button"
            onClick={() => handleOpenEdit(t)}
            className={`${cls.btnPrimary} ${cls.btnSm}`}
            disabled={saving}
          >
            <Pencil size={14} className="mr-[5px]" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => setTaskToDelete(t)}
            className={`${cls.btnDanger} ${cls.btnSm}`}
            disabled={saving}
          >
            <Trash2 size={14} className="mr-[5px]" />
            Delete
          </button>
        </div>
      ),
    },
  ];

  // ─── Render ───

  return (
    <>
      {saving && (
        <div className="fixed inset-0 z-[9500] flex items-center justify-center bg-slate-900/25">
          <div className="h-10 w-10 rounded-full border-4 border-[#24a7f8] border-t-transparent animate-spin" />
        </div>
      )}

      <div className="px-3 sm:px-5 pb-5">
        <div className={cls.panel}>
          <div className={cls.panelHead}>
            <div className={cls.panelTitle}></div>
            <div className="flex items-center gap-2.5">
              <div className="relative" ref={exportRef}>
                <button type="button" className={cls.btnOutline} onClick={() => setShowExport((v) => !v)}>
                  Export
                </button>
                {showExport && (
                  <div className={cls.menu}>
                    <button type="button" className={cls.menuItem} onClick={() => runExport("copy")}>Copy</button>
                    <button type="button" className={cls.menuItem} onClick={() => runExport("excel")}>Excel</button>
                    <button type="button" className={cls.menuItem} onClick={() => runExport("csv")}>CSV</button>
                    <button type="button" className={cls.menuItem} onClick={() => runExport("pdf")}>PDF</button>
                  </div>
                )}
              </div>
              <button type="button" onClick={handleOpenAdd} disabled={!selectedinstId} className={cls.btnPrimary}>
                <Plus size={14} className="mr-[5px]" />
                Add Task
              </button>
            </div>
          </div>

          {/* ── Filters: Institution / Project / Priority ── */}
          <div className="px-3 sm:px-4 pt-3 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3">
            <FilterSelect label="Institution" value={selectedinstId} onChange={handleInstitutionChange}>
              <option value={0}>Select Institution</option>
              {insts.map((i) => (
                <option key={i.inst_id} value={i.inst_id}>{i.comp_name_display}</option>
              ))}
            </FilterSelect>
            <FilterSelect label="Domain" value={filterProjectId} onChange={(v) => setFilterProjectId(Number(v))}>
              <option value={0}>All Domains</option>
              {projects.map((p) => (
                <option key={p.project_id} value={p.project_id}>{p.project_name}</option>
              ))}
            </FilterSelect>
            <FilterSelect label="Priority" value={priorityFilter} onChange={setPriorityFilter}>
              <option value="">All</option>
              <option>Low</option>
              <option>Medium</option>
              <option>High</option>
            </FilterSelect>
          </div>

          {/* ── Entries / Search ── */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-3 sm:px-4 py-3">
            <div className="flex items-center gap-2 text-sm text-slate-700">
              <span>Show</span>
              <select
                className={`${cls.control} w-[72px]`}
                value={entriesPerPage}
                onChange={(e) => setEntriesPerPage(Number(e.target.value))}
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
              <span>entries</span>
            </div>

            <div className="relative w-full sm:w-[260px]">
              <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                className={`${cls.control} w-full !pl-8`}
                type="text"
                placeholder="Search Tasks"
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
              />
            </div>
          </div>

          {/* ── Table ── */}
          <div className={cls.table}>
            {loading ? (
              <div className="p-5 text-center text-sm opacity-70">Loading…</div>
            ) : (
              <CommonDataTable<TaskResponse>
                autoFit
                columns={taskCols}
                data={paginatedTasks}
                sortConfig={sortConfig}
                onSort={handleSort}
                startIndex={startIndex}
                expandedRows={expandedRows}
                onToggleRow={toggleRow}
              />
            )}
          </div>

          {/* ── Pagination ── */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e3e6ea] px-3 sm:px-4 py-3 text-sm text-slate-700">
            <span>
              Showing {totalEntries === 0 ? 0 : startIndex + 1} to {Math.min(endIndex, totalEntries)} of {totalEntries}
            </span>
            <div className="flex items-center gap-3">
              <button type="button" className={`${cls.btnOutline} !min-w-0`} disabled={page === 1} onClick={() => setCurrentPage(page - 1)}>
                Prev
              </button>
              <span>
                Page {page} / {totalPages}
              </span>
              <button type="button" className={`${cls.btnOutline} !min-w-0`} disabled={page >= totalPages} onClick={() => setCurrentPage(page + 1)}>
                Next
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Add / edit task modal ── */}
      {isModalOpen && (
        <Modal title={editingTask ? "Edit Task" : "Add New Task"} dismissOnBackdrop={false} onClose={handleCloseModal}>
          <form onSubmit={handleSubmit} className="space-y-3">
            <label className={cls.field}>
              <span className={cls.label}>Institution</span>
              <select value={selectedinstId} className={cls.input} disabled>
                {insts.map((i) => (
                  <option key={i.inst_id} value={i.inst_id}>{i.comp_name_display}</option>
                ))}
              </select>
            </label>

            <label className={cls.field}>
              <span className={cls.label}>Domain *</span>
              <select name="PROJECT_ID" value={formData.PROJECT_ID} onChange={handleChange} className={cls.input} disabled={!!editingTask} required>
                <option value={0}>Select Domain</option>
                {projects.map((p) => (
                  <option key={p.project_id} value={p.project_id}>{p.project_name}</option>
                ))}
              </select>
            </label>

            <div className={cls.grid2}>
              <label className={cls.field}>
                <span className={cls.label}>Job *</span>
                <select name="MODULE_ID" value={formData.MODULE_ID} onChange={handleChange} className={cls.input} disabled={!!editingTask || !formData.PROJECT_ID} required>
                  <option value={0}>{formData.PROJECT_ID ? "Select Job" : "Select a domain first"}</option>
                  {modalModules.map((m) => (
                    <option key={m.MODULE_ID} value={m.MODULE_ID}>{m.MODULE_NAME}</option>
                  ))}
                </select>
              </label>
              <label className={cls.field}>
                <span className={cls.label}>Task ID *</span>
                <input type="number" name="TASK_ID" min={1} value={formData.TASK_ID || ""} onChange={handleChange} className={cls.input} disabled={!!editingTask} required />
              </label>
            </div>

            <label className={cls.field}>
              <span className={cls.label}>Task Title *</span>
              <input type="text" name="TASK_TITLE" maxLength={200} value={formData.TASK_TITLE} onChange={handleChange} className={cls.input} required />
            </label>

            <label className={cls.field}>
              <span className={cls.label}>Description</span>
              <textarea name="TASK_DESCRIPTION" maxLength={1000} rows={3} value={formData.TASK_DESCRIPTION} onChange={handleChange} className={`${cls.input} min-h-[72px] resize-y`} />
              <span className="self-end text-xs tabular-nums text-gray-400">{formData.TASK_DESCRIPTION.length}/1000</span>
            </label>

            <div className={cls.grid2}>
              <label className={cls.field}>
                <span className={cls.label}>Priority</span>
                <select name="PRIORITY" value={formData.PRIORITY} onChange={handleChange} className={cls.input}>
                  <option>Low</option>
                  <option>Medium</option>
                  <option>High</option>
                </select>
              </label>
              <label className={cls.field}>
                <span className={cls.label}>Deadline *</span>
                <input type="date" name="DEADLINE_DATE" value={formData.DEADLINE_DATE} onChange={handleChange} className={cls.input} required />
              </label>
            </div>

            {/* <label className={cls.field}>
              <span className={cls.label}>Approver (PM / Team Leader) *</span>
              <input type="text" name="APPROVER_BY" maxLength={20} value={formData.APPROVER_BY} onChange={handleChange} className={cls.input} required />
            </label> */}

            <div className={cls.field}>
              <span className={cls.label}>Approver (PM / Team Leader) *</span>
              <input
                type="text"
                aria-label="Search approver"
                placeholder="Search name, id or designation"
                value={approverTerm}
                onChange={(e) => setApproverTerm(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }}
                className={cls.input}
              />
              <ul className="max-h-48 overflow-y-auto rounded-md border border-gray-300">
                {approverMatches.length === 0 && (
                  <li className="px-3 py-2 text-sm text-gray-500">No employees found</li>
                )}
                {approverMatches.slice(0, 100).map((s) => (
                  <li key={s.Staff_Id} className="border-b border-gray-100">
                    <label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-[#e6f1fe]">
                      <input
                        type="radio"
                        name="approver"
                        checked={formData.APPROVER_BY === s.Staff_Id}
                        onChange={() => setFormData((prev) => ({ ...prev, APPROVER_BY: s.Staff_Id }))}
                      />
                      <span className="text-sm">
                        <span className="block font-medium">{s.Staff_Name} ({s.Staff_Id})</span>
                        <span className="block text-xs text-gray-500">{s.DESIG_NAME}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              <span className="text-xs text-gray-500">
                Selected: {approver ? `${approver.Staff_Name} (${approver.Staff_Id})` : formData.APPROVER_BY || "None"}
              </span>
            </div>

            <div className={`${cls.modalActions} border-t border-[#e3e6ea] pt-3`}>
              <button type="button" onClick={handleCloseModal} disabled={saving} className={cls.btnCancel}>Cancel</button>
              <button type="submit" disabled={saving} className={cls.btnPrimary}>
                {saving ? "Saving…" : editingTask ? "Update Task" : "Save Task"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ── Delete confirm modal ── */}
      {taskToDelete && (
        <Modal small elevated title="Delete task?" onClose={() => setTaskToDelete(null)}>
          <p className="mb-4 text-sm text-gray-700">
            This will permanently delete "{taskToDelete.TASK_TITLE}".
          </p>
          <div className={cls.modalActions}>
            <button className={cls.btnCancel} onClick={() => setTaskToDelete(null)}>Cancel</button>
            <button className={cls.btnDangerSolid} onClick={() => handleDelete(taskToDelete)}>Delete task</button>
          </div>
        </Modal>
      )}
    </>
  );
};

export default Tasks;