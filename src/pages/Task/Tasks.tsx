import React, { useState, useEffect, useMemo, useRef } from "react";
import { useLocation } from "react-router-dom";
import { ChevronDown, Pencil, Plus, Trash2, Search, X, Info, Calendar} from "lucide-react";
import { toast } from "react-toastify";
import { createPortal } from "react-dom";
import CommonDataTable, { type ColumnDef } from "../../components/Table/CommonDataTable";
import { exportCopy, exportCSV, exportExcel, exportPDF } from "../../utils/exportUtils";
import { fetchDomainList, type DomainItem } from "../../api/DomainApiService";
import {
  getTaskList,
  insertTask,
  updateTask,
  deleteTask,
  type TaskResponse,
  type TaskPriority,
} from "../../api/TaskApiServices";
import { getJobByDomain, type JobResponse } from "../../api/JobApiService";
import { fetchInstitutionList, type InstitutionData } from "../../api/loginApiServices";

// ─── Shared look & feel and Modal (same as Domain page) ───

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
  const overlayRef = useRef<HTMLDivElement>(null);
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

    // Stop the wheel from scrolling the page behind the modal
    const overlay = overlayRef.current!;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return; // keep browser zoom working

      // allow scrolling inside the modal (form body, textarea) while it can still move
      let el = e.target as HTMLElement | null;
      while (el && el !== overlay) {
        const { overflowY } = getComputedStyle(el);
        if ((overflowY === "auto" || overflowY === "scroll") && el.scrollHeight > el.clientHeight) {
          const canUp = e.deltaY < 0 && el.scrollTop > 0;
          const canDown = e.deltaY > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1;
          if (canUp || canDown) return;
        }
        el = el.parentElement;
      }
      e.preventDefault();
    };
    overlay.addEventListener("wheel", onWheel, { passive: false });

    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    const prevFocus = document.activeElement as HTMLElement | null;
    ref.current?.focus();

    return () => {
      document.removeEventListener("keydown", onKey);
      overlay.removeEventListener("wheel", onWheel);
      const i = modalStack.indexOf(token);
      if (i >= 0) modalStack.splice(i, 1);
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      prevFocus?.focus?.();
    };
  }, []);

  return (
    <div
      ref={overlayRef}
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

const emptyForm = (instId: number) => ({
  INST_ID: instId,
  DIV_ID: DEFAULT_DIV_ID,
  DOMAIN_ID: 0,
  JOB_ID: 0,
  TASK_ID: 0,
  TASK_TITLE: "",
  TASK_DESCRIPTION: "",
  PRIORITY: "Medium" as TaskPriority,
  DEADLINE_DATE: "",
});

const toDateOnly = (value?: string | null) => (value ? value.slice(0, 10) : "");
const fmtDate = (value?: string | null) =>
  value ? value.slice(0, 10).split("-").reverse().join("-") : "-";

const PRIORITY_RANK: Record<string, number> = { Low: 1, Medium: 2, High: 3 };

// getJobByDomain returns [] on failure, so the grid falls back to "Job <id>"
const fetchJobs = (instId: number, domainId: number) =>
  getJobByDomain({ INST_ID: instId, DIV_ID: DEFAULT_DIV_ID, DOMAIN_ID: domainId });

const priorityBadge = (priority: string) => {
  const tone =
    priority === "High" ? badge.red : priority === "Medium" ? badge.yellow : priority === "Low" ? badge.green : badge.gray;
  return <span className={tone}>{priority}</span>;
};

// Toolbar dropdown in the same style as the Domain page
const FilterSelect: React.FC<{
  label: string;
  value: number | string;
  onChange: (value: string) => void;
  disabled?: boolean;
  children: React.ReactNode;
}> = ({ label, value, onChange, disabled, children }) => (
  <div className="flex items-center gap-2 w-full sm:w-auto h-[38px] rounded-md border border-gray-300 bg-white px-2.5 sm:pl-3 sm:pr-2">
    <span className="text-sm text-slate-700 font-semibold whitespace-nowrap shrink-0">{label}</span>
    <span className="text-gray-300 hidden sm:inline">|</span>
    <div className="relative flex items-center flex-1 min-w-0">
      <select
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="appearance-none bg-transparent border-none text-sm text-slate-700 font-medium pr-6 py-0 focus:outline-none focus:ring-0 cursor-pointer w-full truncate disabled:cursor-not-allowed disabled:opacity-50"
      >
        {children}
      </select>
      <ChevronDown size={14} className="absolute right-0 text-gray-400 pointer-events-none" />
    </div>
  </div>
);

const TaskTooltip: React.FC<{ task: TaskResponse; children: React.ReactNode }> = ({ task, children }) => {
  const [pos, setPos] = useState<{ top: number; left: number; arrow: number; above: boolean } | null>(null);

  const show = (e: React.SyntheticEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const width = 288; // w-72
    const center = r.left + r.width / 2;
    const left = Math.max(8, Math.min(center - width / 2, window.innerWidth - width - 8));
    const above = r.top > 280 || r.top > window.innerHeight - r.bottom;
    setPos({ top: above ? r.top - 12 : r.bottom + 12, left, arrow: center - left, above });
  };
  const hide = () => setPos(null);

  // the position is fixed, so close the tooltip when anything scrolls
  useEffect(() => {
    if (!pos) return;
    window.addEventListener("scroll", hide, true);
    return () => window.removeEventListener("scroll", hide, true);
  }, [pos]);

  return (
    <div tabIndex={0} onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide}>
      {children}
      {pos &&
        createPortal(
         <div
  role="tooltip"
  className="pointer-events-none fixed z-[8000] w-72 text-left"
  style={{ top: pos.top, left: pos.left, transform: pos.above ? "translateY(-100%)" : undefined }}
>
  <div className="relative rounded-[14px] border border-[#e3e6ea] bg-white shadow-[0_10px_25px_rgba(0,0,0,0.12)]">
    <div className="flex items-start gap-2.5 rounded-t-[13px] border-b border-[#e3e6ea] bg-[#e3f0ff] px-3.5 py-2.5">
      <Info size={16} className="mt-0.5 shrink-0 text-[#24a7f8]" />
      <h3 className="min-w-0 break-words text-sm font-semibold text-slate-700">{task.TASK_TITLE}</h3>
    </div>

    <div className="px-3.5 py-3">
      <p className="mb-2.5 line-clamp-6 whitespace-pre-line break-words text-sm text-slate-600">
        {task.TASK_DESCRIPTION || "No description"}
      </p>
      <div className="flex items-center justify-between text-xs text-gray-500">
        <span>{priorityBadge(task.PRIORITY)} priority</span>
        <span className="flex items-center gap-1.5">
          <Calendar size={13} className="text-[#24a7f8]" />
          {fmtDate(task.DEADLINE_DATE)}
        </span>
      </div>
    </div>

    <div
      className={`absolute h-3 w-3 -translate-x-1/2 rotate-45 border-[#e3e6ea] ${
        pos.above ? "-bottom-1.5 border-b border-r bg-white" : "-top-1.5 border-l border-t bg-[#e3f0ff]"
      }`}
      style={{ left: pos.arrow }}
    />
  </div>
</div>,
          document.body,
        )}
    </div>
  );
};

const Tasks: React.FC = () => {
  const [insts, setInsts] = useState<InstitutionData[]>([]);
  const [selectedinstId, setSelectedinstId] = useState(() => {
    const saved = sessionStorage.getItem("inst_id");
    return saved ? Number(saved) : 1;
  });
  const [domains, setDomains] = useState<DomainItem[]>([]);
  const [tasks, setTasks] = useState<TaskResponse[]>([]);
  const [filterDomainId, setFilterDomainId] = useState(0); // 0 = all domains
  const [filterJobId, setFilterJobId] = useState(0); // 0 = all jobs
  const [filterJobs, setFilterJobs] = useState<JobResponse[]>([]);
  const [priorityFilter, setPriorityFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskResponse | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<TaskResponse | null>(null);
  const [jobNames, setJobNames] = useState<Record<string, string>>({});
  const [modalJobs, setModalJobs] = useState<JobResponse[]>([]);
  const [formData, setFormData] = useState(emptyForm(selectedinstId));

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

  const getDomainName = (domainId: number) =>
    domains.find((d) => d.domain_id === domainId)?.domain_name ?? `Domain ${domainId}`;
  const getJobName = (domainId: number, jobId: number) =>
    jobNames[`${domainId}-${jobId}`] ?? `Job ${jobId}`;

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

  const fetchDomains = async (instId: number) => {
    try {
      setDomains(await fetchDomainList({ inst_id: instId, div_id: DEFAULT_DIV_ID }));
    } catch (error) {
      console.error("Failed to fetch domains:", error);
      setDomains([]);
    }
  };

  // One job call per distinct domain shown in the grid
  const resolveJobNames = async (data: TaskResponse[]) => {
    const domainIds = [...new Set(data.map((t) => t.DOMAIN_ID))];
    const results = await Promise.all(
      domainIds.map(async (did) => ({ did, list: await fetchJobs(selectedinstId, did) })),
    );
    setJobNames((prev) => {
      const next = { ...prev };
      results.forEach(({ did, list }) =>
        list.forEach((j) => (next[`${did}-${j.JOB_ID}`] = j.JOB_NAME)),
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
        DOMAIN_ID: filterDomainId > 0 ? filterDomainId : undefined,
      });
      setTasks(data);
      resolveJobNames(data);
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
    if (selectedinstId !== 0) fetchDomains(selectedinstId);
    else setDomains([]);
  }, [selectedinstId]);

  useEffect(() => {
    if (selectedinstId !== 0) fetchTasks();
    else setTasks([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedinstId, filterDomainId]);

  // Job filter dropdown follows the Domain filter
  useEffect(() => {
    setFilterJobs([]);
    if (!filterDomainId) return;
    let ignore = false;
    fetchJobs(selectedinstId, filterDomainId).then((data) => {
      if (!ignore) setFilterJobs(data);
    });
    return () => {
      ignore = true;
    };
  }, [selectedinstId, filterDomainId]);

  // Modal job dropdown follows the form's domain
  useEffect(() => {
    setModalJobs([]);
    if (!formData.DOMAIN_ID) return;
    fetchJobs(selectedinstId, formData.DOMAIN_ID).then(setModalJobs);
  }, [selectedinstId, formData.DOMAIN_ID]);

  const handleInstitutionChange = (value: string) => {
    const instId = Number(value);
    setSelectedinstId(instId);
    setFilterDomainId(0);
    setFilterJobId(0);
    setJobNames({}); // domain/job ids repeat across institutions
    sessionStorage.setItem("inst_id", String(instId));
  };

  // ─── Search / Sort / Pagination ───

  const filteredTasks = useMemo(() => {
    const search = tableSearch.trim().toLowerCase();
    return tasks.filter(
      (t) =>
        (!filterJobId || t.JOB_ID === filterJobId) &&
        (!priorityFilter || t.PRIORITY === priorityFilter) &&
        (!search ||
          [
            t.TASK_ID,
            t.TASK_TITLE,
            t.TASK_DESCRIPTION,
            t.PRIORITY,
            getDomainName(t.DOMAIN_ID),
            getJobName(t.DOMAIN_ID, t.JOB_ID),
            fmtDate(t.DEADLINE_DATE),
          ]
            .join(" ")
            .toLowerCase()
            .includes(search)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, tableSearch, filterJobId, priorityFilter, domains, jobNames]);

  const sortedTasks = useMemo(() => {
    const key = sortConfig.key;
    if (!key) return filteredTasks;

    const direction = sortConfig.direction === "asc" ? 1 : -1;
    const value = (t: TaskResponse): string | number => {
      switch (key) {
        case "TASK_ID":
          return t.TASK_ID;
        case "DOMAIN_ID":
          return getDomainName(t.DOMAIN_ID);
        case "JOB_ID":
          return getJobName(t.DOMAIN_ID, t.JOB_ID);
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
  }, [filteredTasks, sortConfig, domains, jobNames]);

  const totalEntries = sortedTasks.length;
  const totalPages = Math.ceil(totalEntries / entriesPerPage) || 1;
  const page = Math.min(currentPage, totalPages); // stays valid after a delete
  const startIndex = (page - 1) * entriesPerPage;
  const endIndex = startIndex + entriesPerPage;
  const paginatedTasks = sortedTasks.slice(startIndex, endIndex);

  useEffect(() => {
    setCurrentPage(1);
  }, [tableSearch, entriesPerPage, selectedinstId, filterDomainId, filterJobId, priorityFilter]);

  // expanded rows are tracked by index, so close them when the rows change
  useEffect(() => {
    setExpandedRows(new Set());
  }, [tasks, tableSearch, filterJobId, priorityFilter, entriesPerPage, currentPage, sortConfig]);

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
    Domain: getDomainName(t.DOMAIN_ID),
    Job: getJobName(t.DOMAIN_ID, t.JOB_ID),
    Title: t.TASK_TITLE,
    Description: t.TASK_DESCRIPTION || "-",
    Priority: t.PRIORITY,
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
    setFormData({
      ...emptyForm(selectedinstId),
      DOMAIN_ID: filterDomainId,
      JOB_ID: filterJobId,
    });
    setEditingTask(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (task: TaskResponse) => {
    setEditingTask(task);
    setFormData({
      INST_ID: selectedinstId,
      DIV_ID: task.DIV_ID,
      DOMAIN_ID: task.DOMAIN_ID,
      JOB_ID: task.JOB_ID,
      TASK_ID: task.TASK_ID,
      TASK_TITLE: task.TASK_TITLE,
      TASK_DESCRIPTION: task.TASK_DESCRIPTION || "",
      PRIORITY: task.PRIORITY,
      DEADLINE_DATE: toDateOnly(task.DEADLINE_DATE),
    });
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingTask(null);
    setFormData(emptyForm(selectedinstId));
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: ["DOMAIN_ID", "JOB_ID", "TASK_ID"].includes(name) ? Number(value) : value,
      ...(name === "DOMAIN_ID" ? { JOB_ID: 0 } : {}),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.DOMAIN_ID) return toast.error("Domain is required");
    if (formData.JOB_ID <= 0) return toast.error("Job is required");
    if (!formData.TASK_TITLE.trim()) return toast.error("Task title is required");
    if (!formData.DEADLINE_DATE) return toast.error("Deadline is required");

    const description = formData.TASK_DESCRIPTION.trim();
    const payload = {
      ...formData,
      TASK_TITLE: formData.TASK_TITLE.trim(),
    };

    setSaving(true);
    try {
      if (editingTask) {
        await updateTask({
          ...payload,
          // "" (not undefined) so that emptying the box really clears the text
          TASK_DESCRIPTION: description,
          ClearDescription: !description && !!editingTask.TASK_DESCRIPTION,
          UPDATED_USER_ID: CURRENT_USER_ID,
        });
        toast.success("Task updated successfully.");
      } else {
        await insertTask({
          ...payload,
          TASK_DESCRIPTION: description || undefined,
          INST_ID: selectedinstId,
          USER_ID: CURRENT_USER_ID,
        });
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
        DOMAIN_ID: task.DOMAIN_ID,
        JOB_ID: task.JOB_ID,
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
    // { label: "Task ID", key: "TASK_ID", sortable: true, priority: 1 },
    {
      label: "Domain",
      key: "DOMAIN_ID",
      sortable: true,
      priority: 4,
      render: (t) => <span className="font-semibold text-slate-800">{getDomainName(t.DOMAIN_ID)}</span>,
    },
    {
      label: "Job",
      key: "JOB_ID",
      sortable: true,
      priority: 7,
      render: (t) => getJobName(t.DOMAIN_ID, t.JOB_ID),
    },
    {
      label: "Task",
      key: "TASK_TITLE",
      sortable: true,
      priority: 2,
      align: "left",
      render: (t) => (
        <TaskTooltip task={t}>
          <div className="max-w-[260px] cursor-pointer">
            <div className="font-semibold text-slate-800 truncate">{t.TASK_TITLE}</div>
            <div className="text-gray-500 truncate">{t.TASK_DESCRIPTION || "-"}</div>
          </div>
        </TaskTooltip>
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
    {
      label: "Actions",
      key: "action",
      sortable: false,
      priority: 8,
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
                Add
              </button>
            </div>
          </div>

          {/* ── Filters: Institution / Domain / Job / Priority ── */}
          <div className="px-3 sm:px-4 pt-3 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3">
            <FilterSelect label="Institution" value={selectedinstId} onChange={handleInstitutionChange}>
              <option value={0}>Select Institution</option>
              {insts.map((i) => (
                <option key={i.inst_id} value={i.inst_id}>{i.comp_name_display}</option>
              ))}
            </FilterSelect>
            <FilterSelect
              label="Domain"
              value={filterDomainId}
              onChange={(v) => {
                setFilterDomainId(Number(v));
                setFilterJobId(0);
              }}
            >
              <option value={0}>All Domains</option>
              {domains.map((d) => (
                <option key={d.domain_id} value={d.domain_id}>{d.domain_name}</option>
              ))}
            </FilterSelect>
            <FilterSelect
              label="Job"
              value={filterJobId}
              disabled={!filterDomainId}
              onChange={(v) => setFilterJobId(Number(v))}
            >
              <option value={0}>All Jobs</option>
              {filterJobs.map((j) => (
                <option key={j.JOB_ID} value={j.JOB_ID}>{j.JOB_NAME}</option>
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
              <select name="DOMAIN_ID" value={formData.DOMAIN_ID} onChange={handleChange} className={cls.input} disabled={!!editingTask} required>
                <option value={0}>Select Domain</option>
                {domains.map((d) => (
                  <option key={d.domain_id} value={d.domain_id}>{d.domain_name}</option>
                ))}
              </select>
            </label>

            <div className={cls.grid2}>
              <label className={cls.field}>
                <span className={cls.label}>Job *</span>
                <select name="JOB_ID" value={formData.JOB_ID} onChange={handleChange} className={cls.input} disabled={!!editingTask || !formData.DOMAIN_ID} required>
                  <option value={0}>{formData.DOMAIN_ID ? "Select Job" : "Select a domain first"}</option>
                  {modalJobs.map((j) => (
                    <option key={j.JOB_ID} value={j.JOB_ID}>{j.JOB_NAME}</option>
                  ))}
                </select>
              </label>
              {editingTask && (
                <label className={cls.field}>
                  <span className={cls.label}>Task ID</span>
                  <input value={formData.TASK_ID} className={cls.input} disabled />
                </label>
              )}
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

            <div className={`${cls.modalActions} border-t border-[#e3e6ea] pt-3`}>
              <button type="button" onClick={handleCloseModal} disabled={saving} className={cls.btnCancel}>Cancel</button>
              <button type="submit" disabled={saving} className={cls.btnPrimary}>
                {saving ? "Saving…" : editingTask ? "Update" : "Save"}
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
            <button className={cls.btnDangerSolid} onClick={() => handleDelete(taskToDelete)}>Delete</button>
          </div>
        </Modal>
      )}
    </>
  );
};

export default Tasks;