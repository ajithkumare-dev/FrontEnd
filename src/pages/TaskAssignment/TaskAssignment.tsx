import React, { useState, useEffect, useMemo, useRef } from "react";
import { ChevronDown, History, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "react-toastify";
import { useLocation } from "react-router-dom";
import Loader from "../../components/Loader/Loader";
import CommonDataTable, { type ColumnDef } from "../../components/Table/CommonDataTable";
import { exportCopy, exportCSV, exportExcel, exportPDF } from "../../utils/exportUtils";
import { fetchDomainList, type DomainItem } from "../../api/DomainApiService";
import { fetchInstitutionList, type InstitutionData, } from "../../api/loginApiServices";
import { getJobByDomain, type JobResponse } from "../../api/JobApiService";
import { deleteTaskAssignment, insertTaskAssignment, listTaskAssignments, updateTaskAssignment,
  type TaskAssignmentDtItem, type TaskAssignmentListResponse, } from "../../api/TaskAssignApiServices";
import { fetchStaffDetails, type StaffDetailsRow, } from "../../api/TransactionApiService";
import WorkHistoryModal from "../../components/TaskAssignment/WorkHistoryModal";
import { FieldError, Modal, Progress, cls, fmt, inputCls, statusClass, statusLabel, } from "../../components/TaskAssignment/taskUi";
import { getTaskList, type TaskResponse } from "../../api/TaskApiServices";
import TaskModal from "../../components/TaskAssignment/TaskModel";
import { listDomainTaskMapping } from "../../api/DomainTaskMappingApiService";

const DEFAULT_DIV_ID = 1;

// ─── Extra look & feel (same as Domain page) ────────────────────────────────────

const ui = {
  // not clipped by overflow so the Export dropdown can overlap the table
  panel: "bg-white rounded-[14px] shadow-[0_10px_25px_rgba(0,0,0,0.08)] mt-2.5",
  btnOutline:
    "inline-flex items-center justify-center h-[34px] px-3.5 rounded-md text-sm font-medium whitespace-nowrap " +
    "bg-white text-slate-700 border border-gray-300 hover:bg-gray-50 transition-all duration-200 " +
    "focus:outline-none focus-visible:ring-2 focus-visible:ring-[#24a7f8] disabled:opacity-50 disabled:cursor-not-allowed",
  menu: "absolute right-0 top-full z-20 mt-1 w-32 overflow-hidden rounded-md border border-gray-200 bg-white py-1 shadow-lg",
  menuItem: "block w-full px-3 py-1.5 text-left text-sm text-slate-700 hover:bg-gray-100",
  control:
    "h-[34px] rounded-md border border-gray-300 bg-white px-2.5 text-sm text-slate-700 focus:outline-none focus:border-[#24a7f8] focus:ring-1 focus:ring-[#24a7f8]",
  // styles the <table> rendered inside CommonDataTable
  table:
    "pb-1 [&_table]:border-collapse [&_table]:text-sm [&_th]:bg-[#e3f0ff] [&_th]:px-2.5 [&_th]:py-2.5 [&_th]:font-semibold [&_th]:text-slate-700 " +
    "[&_td]:px-2.5 [&_td]:py-2 [&_td]:align-middle [&_th]:border [&_td]:border [&_th]:border-[#e3e6ea] [&_td]:border-[#e3e6ea] [&_tbody_tr:hover]:bg-[#fafbfc]",
};

// ─── Types ──────────────────────────────────────────────────────────────────────

interface Row {
  key: string;
  EMP_ID: string;
  persisted: boolean;
  EMP_TEXT: string;
  EMP_NAME: string;
}

interface AssignmentSummary {
  key: string;
  DOMAIN_ID: number;
  JOB_ID: number;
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

// getJobByDomain returns [] on failure
const fetchJobs = (instId: number, domainId: number): Promise<JobResponse[]> =>
  getJobByDomain({ INST_ID: instId, DIV_ID: DEFAULT_DIV_ID, DOMAIN_ID: domainId });

const avgProgress = (a: AssignmentSummary) =>
  a.employees.length
    ? a.employees.reduce((s, e) => s + (Number(e.COMPLETION_PERCENT) || 0), 0) / a.employees.length
    : 0;

const allocationLabel = (a: AssignmentSummary) => {
  const by = (a.TASK_ASSIGNED_BY ?? "").trim().toLowerCase();
  return a.employees.every((e) => (e.EMP_ID ?? "").trim().toLowerCase() === by)
    ? "Self assigned"
    : "Approver assigned";
};

const FilterSelect: React.FC<{
  label: string;
  value: number | string;
  onChange: (value: string) => void;
  disabled?: boolean;
  children: React.ReactNode;
}> = ({ label, value, onChange, disabled, children }) => (
  <div className="flex items-center gap-2 w-full sm:w-auto sm:max-w-[320px] h-[38px] rounded-md border border-gray-300 bg-white px-2.5 sm:pl-3 sm:pr-2">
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

// ─── Page ───────────────────────────────────────────────────────────────────────

const TaskAssignment: React.FC = () => {
  const [insts, setInsts] = useState<InstitutionData[]>([]);

  const [selectedinstId, setSelectedinstId] = useState(() => {
    const savedInstId = sessionStorage.getItem("inst_id");
    return savedInstId ? Number(savedInstId) : 1;
  });

  const [domains, setDomains] = useState<DomainItem[]>([]);
  const [filterDomainId, setFilterDomainId] = useState<number | null>(null);
  const [filterJobId, setFilterJobId] = useState<number | null>(null);
  const [filterTaskId, setFilterTaskId] = useState<number | null>(null);

  const [listRows, setListRows] = useState<TaskAssignmentListResponse[]>([]);
  const [jobNames, setJobNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState<boolean>(false);
  const [saving, setSaving] = useState(false);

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

  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingTaskId, setEditingTaskId] = useState<number | null>(null);
  const [formDomainId, setFormDomainId] = useState<number | null>(null);
  const [formJobId, setFormJobId] = useState<number | null>(null);
  const [modalJobs, setModalJobs] = useState<JobResponse[]>([]);
  const [taskTitle, setTaskTitle] = useState("");

  const [formTaskId, setFormTaskId] = useState<number | null>(null);
  const [modalTasks, setModalTasks] = useState<TaskResponse[]>([]);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);

  const [staffList, setStaffList] = useState<StaffDetailsRow[]>([]);
  const [empSuggestRow, setEmpSuggestRow] = useState<string | null>(null);
  const [assignedDate, setAssignedDate] = useState(today());
  const [rows, setRows] = useState<Row[]>([]);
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

  const handleInstitutionChange = (value: string) => {
    const instId = Number(value);
    setSelectedinstId(instId);
    setFilterDomainId(null);
    setFilterJobId(null);
    setFilterTaskId(null);
    setJobNames({}); // domain/job ids repeat across institutions
    sessionStorage.setItem("inst_id", String(instId));
  };

  // ---------- domains ----------

  const fetchDomains = async () => {
    try {
      const data = await fetchDomainList({
        inst_id: selectedinstId,
        div_id: DEFAULT_DIV_ID,
      });
      setDomains(data);
    } catch (error) {
      console.error("Failed to fetch Domain", error);
      setDomains([]);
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
    const domainIds = [...new Set(data.map((r) => r.DOMAIN_ID))];
    const jobResults = await Promise.all(
      domainIds.map(async (did) => ({
        did,
        list: await fetchJobs(selectedinstId, did),
      })),
    );
    setJobNames((prev) => {
      const next = { ...prev };
      jobResults.forEach(({ did, list }) =>
        list.forEach((j) => (next[`${did}-${j.JOB_ID}`] = j.JOB_NAME)),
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
        DOMAIN_ID: filterDomainId,
      });
      setListRows(data);
      resolveNames(data);
    } catch (error) {
      console.error("Failed to fetch task assignments", error);
      toast.error("Could not load task assignments. Please try again.");
      setListRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedinstId !== 0) {
      fetchDomains();
    } else {
      setDomains([]);
    }
  }, [selectedinstId]);

  useEffect(() => {
    if (selectedinstId !== 0) {
      fetchAssignments();
    } else {
      setListRows([]);
    }
  }, [selectedinstId, filterDomainId]);

  const assignments = useMemo<AssignmentSummary[]>(() => {
    const map = new Map<string, AssignmentSummary>();
    listRows.forEach((r) => {
      const key = `${r.DOMAIN_ID}-${r.JOB_ID}-${r.TASK_ID}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          DOMAIN_ID: r.DOMAIN_ID,
          JOB_ID: r.JOB_ID,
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

  const domainLabel = (id: number) =>
    domains.find((d) => d.domain_id === id)?.domain_name ?? String(id);
  const jobLabel = (did: number, jid: number) =>
    jobNames[`${did}-${jid}`] ?? String(jid);

  // ---------- Job / Task filters ----------

  // job ids are only meaningful within a domain, and task ids within a job
  const jobOptions = [
    ...new Set(
      assignments.filter((a) => a.DOMAIN_ID === filterDomainId).map((a) => a.JOB_ID),
    ),
  ];
  const activeJobId =
    filterJobId !== null && jobOptions.includes(filterJobId) ? filterJobId : null;

  const taskOptions = assignments.filter(
    (a) => a.DOMAIN_ID === filterDomainId && a.JOB_ID === activeJobId,
  );
  const activeTaskId =
    filterTaskId !== null && taskOptions.some((a) => a.TASK_ID === filterTaskId)
      ? filterTaskId
      : null;

  // ---------- Search / Sort / Pagination ----------

  const filteredAssignments = useMemo(() => {
    const base = assignments.filter(
      (a) =>
        (activeJobId === null || a.JOB_ID === activeJobId) &&
        (activeTaskId === null || a.TASK_ID === activeTaskId),
    );
    const s = tableSearch.trim().toLowerCase();
    if (!s) return base;
    return base.filter((a) =>
      [
        a.TASK_ID,
        domainLabel(a.DOMAIN_ID),
        jobLabel(a.DOMAIN_ID, a.JOB_ID),
        a.TASK_TITLE,
        a.TASK_ASSIGNED_BY,
        allocationLabel(a),
        fmt(a.ASSIGNED_DATE),
        ...a.employees.map((e) => `${empLabel(e.EMP_ID)} ${statusLabel(e.TASK_STATUS)}`),
      ]
        .join(" ")
        .toLowerCase()
        .includes(s),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignments, activeJobId, activeTaskId, tableSearch, domains, jobNames, staffList]);

  const sortedAssignments = useMemo(() => {
    const key = sortConfig.key;
    if (!key) return filteredAssignments;

    const direction = sortConfig.direction === "asc" ? 1 : -1;
    const value = (a: AssignmentSummary): string | number => {
      switch (key) {
        case "DOMAIN_ID":
          return domainLabel(a.DOMAIN_ID);
        case "JOB_ID":
          return jobLabel(a.DOMAIN_ID, a.JOB_ID);
        case "TASK_ID":
          return a.TASK_ID;
        case "ASSIGNED_DATE":
          return toDateInput(a.ASSIGNED_DATE);
        case "progress":
          return avgProgress(a);
        case "allocation":
          return allocationLabel(a);
        default:
          return String((a as any)[key] ?? "");
      }
    };

    return [...filteredAssignments].sort((a, b) => {
      const va = value(a);
      const vb = value(b);
      if (typeof va === "number" && typeof vb === "number") return (va - vb) * direction;
      return String(va).localeCompare(String(vb), undefined, { numeric: true }) * direction;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredAssignments, sortConfig, domains, jobNames]);

  const totalEntries = sortedAssignments.length;
  const totalPages = Math.ceil(totalEntries / entriesPerPage) || 1;
  const page = Math.min(currentPage, totalPages); // stays valid after a delete
  const startIndex = (page - 1) * entriesPerPage;
  const endIndex = startIndex + entriesPerPage;
  const paginatedAssignments = sortedAssignments.slice(startIndex, endIndex);

  useEffect(() => {
    setCurrentPage(1);
  }, [tableSearch, entriesPerPage, selectedinstId, filterDomainId, activeJobId, activeTaskId]);

  // expanded rows are tracked by index, so close them when the rows change
  useEffect(() => {
    setExpandedRows(new Set());
  }, [listRows, tableSearch, entriesPerPage, currentPage, sortConfig, activeJobId, activeTaskId]);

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

  // ---------- Export ----------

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
  const exportData = sortedAssignments.map((a) => ({
    "Task ID": a.TASK_ID,
    Domain: domainLabel(a.DOMAIN_ID),
    Job: jobLabel(a.DOMAIN_ID, a.JOB_ID),
    Task: a.TASK_TITLE || "-",
    "Assigned By": a.TASK_ASSIGNED_BY || "-",
    Allocation: allocationLabel(a),
    "Assigned Date": fmt(a.ASSIGNED_DATE),
    Employees: a.employees
      .map((e) => `${empLabel(e.EMP_ID)} - ${statusLabel(e.TASK_STATUS)}`)
      .join(", "),
    "Progress %": Math.round(avgProgress(a)),
  }));

  const runExport = async (type: "copy" | "excel" | "csv" | "pdf") => {
    setShowExport(false);
    if (exportData.length === 0) return toast.warning("No data to export");

    try {
      if (type === "copy") {
        await exportCopy(exportData);
        toast.success("Copied to clipboard");
      } else if (type === "excel") exportExcel(exportData, "task-assignments.xlsx");
      else if (type === "csv") exportCSV(exportData, "task-assignments.csv");
      else exportPDF(exportData, "task-assignments.pdf", "Task Assignments");
    } catch (error) {
      console.error("Export failed:", error);
      toast.error("Export failed");
    }
  };

  // ---------- modal dropdowns ----------

  useEffect(() => {
    setModalJobs([]);
    if (formDomainId === null) return;
    (async () => {
      setModalJobs(await fetchJobs(selectedinstId, formDomainId));
    })();
  }, [selectedinstId, formDomainId]);

  // --------- modal tasks ----------
  useEffect(() => {
    setModalTasks([]);
    if (formDomainId === null || formJobId === null) return;
    let ignore = false;
    getTaskList({
      INST_ID: selectedinstId,
      DIV_ID: DEFAULT_DIV_ID,
      DOMAIN_ID: formDomainId,
      JOB_ID: formJobId,
    }).then((data) => {
      if (!ignore) setModalTasks(data);
    });
    return () => {
      ignore = true;
    };
  }, [selectedinstId, formDomainId, formJobId]);

  const selectTask = (task?: TaskResponse) => {
    setFormTaskId(task?.TASK_ID ?? null);
    setTaskTitle(task?.TASK_TITLE ?? "");
  };

  const isAssigned = (taskId: number) =>
    listRows.some(
      (r) => r.DOMAIN_ID === formDomainId && r.JOB_ID === formJobId && r.TASK_ID === taskId,
    );

  // auto-fill employees from the Domain + Job mapping (new assignments only)
  useEffect(() => {
    if (!isModalOpen || editingTaskId !== null) return;
    setRows([]);
    if (formDomainId === null || formJobId === null) return;
    let ignore = false;
    listDomainTaskMapping({
      INST_ID: selectedinstId,
      DIV_ID: DEFAULT_DIV_ID,
      DOMAIN_ID: formDomainId,
      JOB_ID: formJobId,
    })
      .then((data) => {
        if (ignore || data.length === 0) return;
        // EMP_NAME is filled in by the existing staffList effect
        setRows(data.map((m) => ({ ...newRow(), EMP_ID: m.STAFF_ID, EMP_TEXT: m.STAFF_ID })));
      })
      .catch(() => toast.error("Could not load mapped employees"));
    return () => {
      ignore = true;
    };
  }, [isModalOpen, editingTaskId, selectedinstId, formDomainId, formJobId]);

  // ---------- form helpers ----------

  const resetForm = () => {
    setEditingTaskId(null);
    setFormDomainId(null);
    setFormJobId(null);
    setTaskTitle("");
    setEmpSuggestRow(null);
    setAssignedDate(today());
    setRows([]);
    setSubmitted(false);
    setFormTaskId(null);
    setIsTaskModalOpen(false);
  };

  const updateRow = (key: string, patch: Partial<Row>) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const errors = useMemo(() => {
    const e: Record<string, string> = {};
    if (formDomainId === null) e.domain = "Select a domain";
    if (formJobId === null) e.job = "Select a job";
    if (editingTaskId === null && formTaskId === null) e.task = "Select a task";
    if (!assignedDate) e.date = "Assigned date is required";
    const ids = rows.map((r) => r.EMP_ID.trim().toLowerCase());
    if (rows.length === 0) e.employees = "Add at least one employee";
    else if (ids.some((id) => !id)) e.employees = "Select an employee from the list for every row";
    else if (new Set(ids).size !== ids.length) e.employees = "An employee can only appear once in an assignment";
    return e;
  }, [formDomainId, formJobId, formTaskId, editingTaskId, assignedDate, rows]);

  const err = (k: string) => (submitted ? errors[k] : undefined);

  const toDetails = (): TaskAssignmentDtItem[] =>
    rows.map((r) => ({ EMP_ID: r.EMP_ID.trim() }));

  const snapshot = () =>
    JSON.stringify([formDomainId, formJobId, taskTitle, assignedDate, rows.map((r) => r.EMP_ID)]);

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
    baseForm.current = JSON.stringify([null, null, "", today(), []]);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (a: AssignmentSummary) => {
    resetForm();
    const date = toDateInput(a.ASSIGNED_DATE) || today();
    baseForm.current = JSON.stringify([
      a.DOMAIN_ID,
      a.JOB_ID,
      a.TASK_TITLE,
      date,
      a.employees.map((e) => e.EMP_ID),
    ]);
    setEditingTaskId(a.TASK_ID);
    setFormDomainId(a.DOMAIN_ID);
    setFormJobId(a.JOB_ID);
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
      DOMAIN_ID: formDomainId as number,
      JOB_ID: formJobId as number,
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
      confirmLabel: "Delete",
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
        DOMAIN_ID: a.DOMAIN_ID,
        JOB_ID: a.JOB_ID,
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

  // ---------- Table columns ----------

  const assignmentCols: ColumnDef<AssignmentSummary>[] = [
    { label: "S.No", key: "serial", sortable: false, priority: 9 },
    {
      label: "Domain Name",
      key: "DOMAIN_ID",
      sortable: true,
      priority: 3,
      render: (a) => domainLabel(a.DOMAIN_ID),
    },
    {
      label: "Jobs Name",
      key: "JOB_ID",
      sortable: true,
      priority: 5,
      render: (a) => jobLabel(a.DOMAIN_ID, a.JOB_ID),
    },
    {
      label: "Task",
      key: "TASK_TITLE",
      sortable: true,
      priority: 1,
      align: "left",
      render: (a) => (
        <span className="inline-block min-w-[160px] max-w-[280px] break-words">
          {a.TASK_TITLE || "-"}
        </span>
      ),
    },
    {
      label: "Assigned By",
      key: "TASK_ASSIGNED_BY",
      sortable: true,
      priority: 7,
      render: (a) => a.TASK_ASSIGNED_BY || "-",
    },
    {
      label: "Allocation",
      key: "allocation",
      sortable: true,
      priority: 7,
      render: (a) => (
        <span
          className={`whitespace-nowrap font-semibold ${
            allocationLabel(a) === "Self assigned" ? "text-[#1d4ed8]" : "text-gray-700"
          }`}
        >
          {allocationLabel(a)}
        </span>
      ),
    },
    {
      label: "Employees",
      key: "employees",
      sortable: false,
      priority: 2,
      render: (a) => (
        <div className="flex flex-wrap justify-center gap-x-3 gap-y-1">
          {a.employees.map((emp) => (
            <span
              key={emp.EMP_ID}
              className={`${statusClass(emp.TASK_STATUS)} !min-w-0 !p-0 !bg-transparent !border-0 !rounded-none !shadow-none !cursor-default`}
            >
              {empLabel(emp.EMP_ID)} · {statusLabel(emp.TASK_STATUS)}
            </span>
          ))}
        </div>
      ),
    },
    {
      label: "Assigned Date",
      key: "ASSIGNED_DATE",
      sortable: true,
      priority: 6,
      render: (a) => <span className="whitespace-nowrap">{fmt(a.ASSIGNED_DATE)}</span>,
    },
    {
      label: "Progress",
      key: "progress",
      sortable: true,
      priority: 4,
      render: (a) => <Progress value={avgProgress(a)} />,
    },
    {
      label: "Action",
      key: "action",
      sortable: false,
      priority: 10,
      align: "center",
      render: (a) => (
        <div className="flex justify-center gap-1">
          <button
            type="button"
            className={`${cls.btnPrimary} ${cls.btnSm}`}
            title="Edit"
            aria-label="Edit"
            onClick={() => handleOpenEdit(a)}
          >
            <Pencil size={14} className="xl:mr-[5px]" />
            <span className="hidden xl:inline">Edit</span>
          </button>
          <button
            type="button"
            className={`${cls.btnDanger} ${cls.btnSm}`}
            title="Delete"
            aria-label="Delete"
            onClick={() => askDelete(a)}
          >
            <Trash2 size={14} className="xl:mr-[5px]" />
            <span className="hidden xl:inline">Delete</span>
          </button>
          <button
            type="button"
            className={`${cls.btnSecondary} ${cls.btnSm}`}
            title="View"
            aria-label="View"
            onClick={() => handleOpenView(a)}
          >
            <History size={14} className="xl:mr-[5px]" />
            <span className="hidden xl:inline">View</span>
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
          <div className={cls.panelHead}>
            <div className={cls.panelTitle}></div>
            <div className="flex items-center gap-2.5">
              <div className="relative" ref={exportRef}>
                <button
                  type="button"
                  className={`${ui.btnOutline} min-w-[120px] hover:-translate-y-0.5`}
                  onClick={() => setShowExport((v) => !v)}
                >
                  Export
                </button>
                {showExport && (
                  <div className={ui.menu}>
                    <button type="button" className={ui.menuItem} onClick={() => runExport("copy")}>Copy</button>
                    <button type="button" className={ui.menuItem} onClick={() => runExport("excel")}>Excel</button>
                    <button type="button" className={ui.menuItem} onClick={() => runExport("csv")}>CSV</button>
                    <button type="button" className={ui.menuItem} onClick={() => runExport("pdf")}>PDF</button>
                  </div>
                )}
              </div>
              <button type="button" className={cls.btnPrimary} onClick={handleOpenAdd} disabled={!selectedinstId}>
                <Plus size={14} className="mr-[5px]" />
                Add
              </button>
            </div>
          </div>

          {/* ── Filters: Institution / Domain / Job / Task ── */}
          <div className="px-3 sm:px-4 pt-3 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3">
            <FilterSelect label="Institution" value={selectedinstId} onChange={handleInstitutionChange}>
              <option value={0}>Select Institution</option>
              {insts.map((i) => (
                <option key={i.inst_id} value={i.inst_id}>{i.comp_name_display}</option>
              ))}
            </FilterSelect>
            <FilterSelect
              label="Domain"
              value={filterDomainId ?? ""}
              onChange={(v) => {
                setFilterDomainId(v === "" ? null : Number(v));
                setFilterJobId(null);
                setFilterTaskId(null);
              }}
            >
              <option value="">All Domains</option>
              {domains.map((d) => (
                <option key={d.domain_id} value={d.domain_id}>{d.domain_name}</option>
              ))}
            </FilterSelect>
            <FilterSelect
              label="Job"
              value={activeJobId ?? ""}
              disabled={filterDomainId === null}
              onChange={(v) => {
                setFilterJobId(v === "" ? null : Number(v));
                setFilterTaskId(null);
              }}
            >
              <option value="">All Jobs</option>
              {jobOptions.map((jid) => (
                <option key={jid} value={jid}>{jobLabel(filterDomainId as number, jid)}</option>
              ))}
            </FilterSelect>
            <FilterSelect
              label="Task"
              value={activeTaskId ?? ""}
              disabled={activeJobId === null}
              onChange={(v) => setFilterTaskId(v === "" ? null : Number(v))}
            >
              <option value="">All Tasks</option>
              {taskOptions.map((a) => (
                <option key={a.TASK_ID} value={a.TASK_ID}>{a.TASK_TITLE}</option>
              ))}
            </FilterSelect>
          </div>

          {/* ── Entries / Search ── */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-3 sm:px-4 py-3">
            <div className="flex items-center gap-2 text-sm text-slate-700">
              <span>Show</span>
              <select
                className={`${ui.control} w-[72px]`}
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
                id="as-search"
                className={`${ui.control} w-full !pl-8`}
                type="text"
                placeholder="Search Assignments"
                aria-label="Search assignments"
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="px-3 sm:px-4 pb-2 hidden sm:block text-xs text-gray-500">
            Click View to see work history for the task.
          </div>

          {/* ── Table ── */}
          <div className={ui.table}>
            {loading ? (
              <div className="p-5 text-center text-sm opacity-70">Loading…</div>
            ) : (
              <CommonDataTable<AssignmentSummary>
                autoFit
                columns={assignmentCols}
                data={paginatedAssignments}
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
              Showing {totalEntries === 0 ? 0 : startIndex + 1} to{" "}
              {Math.min(endIndex, totalEntries)} of {totalEntries}
            </span>
            <div className="flex items-center gap-3">
              <button type="button" className={`${ui.btnOutline} !min-w-0`} disabled={page === 1} onClick={() => setCurrentPage(page - 1)}>
                Prev
              </button>
              <span>
                Page {page} / {totalPages}
              </span>
              <button type="button" className={`${ui.btnOutline} !min-w-0`} disabled={page >= totalPages} onClick={() => setCurrentPage(page + 1)}>
                Next
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ───── Add / edit assignment modal ───── */}
      {isModalOpen && (
        <Modal
          title={editingTaskId !== null ? "Edit Assignment" : "Add Assignment"}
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
                <label htmlFor="as-form-domain" className={cls.label}>Domain *</label>
                <select
                  id="as-form-domain"
                  value={formDomainId ?? ""}
                  onChange={(e) => {
                    setFormDomainId(Number(e.target.value) || null);
                    setFormJobId(null);
                    selectTask();
                  }}
                  className={inputCls(err("domain"))}
                  aria-invalid={!!err("domain")}
                  disabled={editingTaskId !== null}
                >
                  <option value="">Select Domain</option>
                  {domains.map((d) => (
                    <option key={d.domain_id} value={d.domain_id}>
                      {d.domain_name}
                    </option>
                  ))}
                </select>
                <FieldError msg={err("domain")} />
              </div>

              <div className={cls.field}>
                <label htmlFor="as-form-job" className={cls.label}>Job *</label>
                <select
                  id="as-form-job"
                  value={formJobId ?? ""}
                  onChange={(e) => { setFormJobId(Number(e.target.value) || null); selectTask(); }}
                  className={inputCls(err("job"))}
                  aria-invalid={!!err("job")}
                  disabled={editingTaskId !== null || formDomainId === null}
                >
                  <option value="">
                    {formDomainId === null ? "Select a domain first" : "Select Job"}
                  </option>
                  {modalJobs.map((j) => (
                    <option key={j.JOB_ID} value={j.JOB_ID}>
                      {j.JOB_NAME}
                    </option>
                  ))}
                </select>
                <FieldError msg={err("job")} />
              </div>
            </div>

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
                  disabled={editingTaskId !== null || formJobId === null}
                >
                  {editingTaskId !== null ? (
                    <option value={editingTaskId}>{taskTitle}</option>
                  ) : (
                    <>
                      <option value="">
                        {formJobId === null ? "Select a job first" : "Select Task"}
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
                    disabled={formJobId === null}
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
                    {rows.length === 0 && (
                      <tr>
                        <td colSpan={2} className={cls.td}>
                          {formJobId === null
                            ? "Select a domain and job to load mapped employees."
                            : "No employees added. Click Add Employee."}
                        </td>
                      </tr>
                    )}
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
                {saving ? "Saving..." : editingTaskId !== null ? "Update" : "Save"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {isTaskModalOpen && formDomainId !== null && formJobId !== null && (
        <TaskModal
          instId={selectedinstId}
          divId={DEFAULT_DIV_ID}
          domainId={formDomainId}
          jobId={formJobId}
          domainName={domainLabel(formDomainId)}
          jobName={modalJobs.find((j) => j.JOB_ID === formJobId)?.JOB_NAME ?? String(formJobId)}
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
          domainId={historyView.a.DOMAIN_ID}
          jobId={historyView.a.JOB_ID}
          taskId={historyView.a.TASK_ID}
          taskTitle={historyView.a.TASK_TITLE}
          domainName={domainLabel(historyView.a.DOMAIN_ID)}
          jobName={jobLabel(historyView.a.DOMAIN_ID, historyView.a.JOB_ID)}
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