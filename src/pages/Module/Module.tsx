import React, { useState, useEffect, useMemo, useRef } from "react";
import { toast } from "react-toastify";
import { useLocation } from "react-router-dom";
import { ChevronDown, Pencil, Plus, Trash2, X } from "lucide-react";
import CommonDataTable, { type ColumnDef } from "../../components/Table/CommonDataTable";
import { exportCopy, exportCSV, exportExcel, exportPDF } from "../../utils/exportUtils";

import {
  getPrjmoduleByProject,
  insertPrjmodule,
  updatePrjmodule,
  deletePrjmodule,
  type PrjmoduleResponse,
} from "../../api/ModuleApiService";
import { fetchProjectList, type ProjectItem } from "../../api/ProjectApiService";
import {
  fetchInstitutionList,
  type InstitutionData,
} from "../../api/loginApiServices";

const CURRENT_USER_ID = "SYS_ADMIN";
const DEFAULT_DIV_ID = 1;

// ─── Shared look & feel (matches Project / Tasks) ──────────────────────────────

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
  grid2: "grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3",

  panel: "bg-white rounded-[14px] shadow-[0_10px_25px_rgba(0,0,0,0.08)] mt-2.5",
  panelHead:
    "flex flex-wrap gap-3 justify-between items-center px-4 py-3.5 border-b border-[#e3e6ea]",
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
//   red: `${badgeBase} bg-[#fdecec] text-[#b42318] border-[#f5b5b0]`,
//   gray: `${badgeBase} bg-gray-100 text-gray-700 border-gray-300`,
// };

const badgeBase = "text-[13px] font-semibold";
const badge = {
  green: `${badgeBase} text-[#166534]`,
  gray: `${badgeBase} text-gray-700`,
  red: `${badgeBase} text-[#b42318]`,
};
// ─── Modal ─────────────────────────────────────────────────────────────────────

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

  const width = small ? "max-w-[420px]" : "max-w-[560px]";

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
          <h2 className="text-base sm:text-lg font-semibold leading-snug text-slate-800">
            {title}
          </h2>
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

// ─── Helpers ───────────────────────────────────────────────────────────────────

type ConfirmState = {
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void | Promise<void>;
} | null;

const fmtDate = (value?: string | null) =>
  value ? value.slice(0, 10).split("-").reverse().join("-") : "-";

const statusText = (status: string) =>
  status === "Y" ? "Live" : status === "N" ? "Inactive" : status;

// ─── Page ──────────────────────────────────────────────────────────────────────

const Prjmodule: React.FC = () => {
  const location = useLocation();
  const path = location.pathname.replace("/", "");

  const [insts, setInsts] = useState<InstitutionData[]>([]);
  const [selectedinstId, setSelectedinstId] = useState<number>(() => {
    const savedInstId = sessionStorage.getItem("inst_id");
    return savedInstId ? Number(savedInstId) : 1;
  });

  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<number>(0);

  const [rows, setRows] = useState<PrjmoduleResponse[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingRow, setEditingRow] = useState<PrjmoduleResponse | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState>(null);

  const [formData, setFormData] = useState({
    PROJECT_ID: 0,
    MODULE_ID: 0,
    MODULE_NAME: "",
    MODULE_SNAME: "",
    LIVE_TAG: "Y",
  });

  // filters
  const [statusFilter, setStatusFilter] = useState("");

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

  const projectNameById = useMemo(
    () => new Map(projects.map((p) => [p.project_id, p.project_name])),
    [projects],
  );
  const projectName = (id: number) => projectNameById.get(id) ?? `#${id}`;

  // ---------- Institutions ----------

  useEffect(() => {
    loadInstitutions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadInstitutions = async () => {
    try {
      const response = await fetchInstitutionList(path, 0);
      if (response.status === 200 && response.data.length > 0) {
        setInsts(response.data);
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
    setSelectedProjectId(0);
    sessionStorage.setItem("inst_id", String(instId));
  };

  // ---------- Projects ----------

  useEffect(() => {
    if (selectedinstId !== 0) {
      fetchProjects(selectedinstId);
    } else {
      setProjects([]);
      setSelectedProjectId(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedinstId]);

  const fetchProjects = async (instId: number) => {
    try {
      const data = await fetchProjectList({ inst_id: instId, div_id: DEFAULT_DIV_ID });
      setProjects(data);
      setSelectedProjectId(data.length > 0 ? data[0].project_id : 0);
    } catch (error) {
      console.error("Failed to fetch domains", error);
      toast.error("Failed to load domains.");
    }
  };

  // ---------- Grid rows ----------

  useEffect(() => {
    if (selectedProjectId !== 0) {
      fetchRows(selectedProjectId);
    } else {
      setRows([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedProjectId]);

  const fetchRows = async (projectId: number) => {
    setLoading(true);
    try {
      const data = await getPrjmoduleByProject({
        INST_ID: selectedinstId,
        DIV_ID: DEFAULT_DIV_ID,
        PROJECT_ID: projectId,
      });
      setRows(data);
    } catch (error) {
      console.error("Failed to fetch domain jobs", error);
      toast.error("Failed to load domain jobs.");
    } finally {
      setLoading(false);
    }
  };

  // ---------- Search / Sort / Pagination ----------

  const filteredRows = useMemo(() => {
    const search = tableSearch.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (!statusFilter || r.MODULE_STATUS === statusFilter) &&
        (!search ||
          [
            projectName(r.PROJECT_ID),
            r.MODULE_ID,
            r.MODULE_NAME,
            r.MODULE_SNAME,
            statusText(r.MODULE_STATUS),
            fmtDate(r.ENTRY_DATE),
          ]
            .join(" ")
            .toLowerCase()
            .includes(search)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, tableSearch, statusFilter, projectNameById]);

  const sortedRows = useMemo(() => {
    const key = sortConfig.key;
    if (!key) return filteredRows;

    const direction = sortConfig.direction === "asc" ? 1 : -1;
    const value = (r: PrjmoduleResponse): string | number => {
      switch (key) {
        case "PROJECT_ID":
          return projectName(r.PROJECT_ID);
        case "MODULE_ID":
          return r.MODULE_ID;
        case "MODULE_STATUS":
          return statusText(r.MODULE_STATUS);
        case "ENTRY_DATE":
          return r.ENTRY_DATE ?? "";
        default:
          return String((r as any)[key] ?? "");
      }
    };

    return [...filteredRows].sort((a, b) => {
      const va = value(a);
      const vb = value(b);
      if (typeof va === "number" && typeof vb === "number") return (va - vb) * direction;
      return String(va).localeCompare(String(vb), undefined, { numeric: true }) * direction;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredRows, sortConfig, projectNameById]);

  const totalEntries = sortedRows.length;
  const totalPages = Math.ceil(totalEntries / entriesPerPage) || 1;
  const page = Math.min(currentPage, totalPages);
  const startIndex = (page - 1) * entriesPerPage;
  const endIndex = startIndex + entriesPerPage;
  const paginatedRows = sortedRows.slice(startIndex, endIndex);

  useEffect(() => {
    setCurrentPage(1);
  }, [tableSearch, entriesPerPage, selectedinstId, selectedProjectId, statusFilter]);

  // expanded rows are tracked by index, so close them when the rows change
  useEffect(() => {
    setExpandedRows(new Set());
  }, [rows, tableSearch, statusFilter, entriesPerPage, currentPage, sortConfig]);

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
  const exportData = sortedRows.map((r) => ({
    Project: projectName(r.PROJECT_ID),
    "Job ID": r.MODULE_ID,
    "Job Name": r.MODULE_NAME,
    "Short Name": r.MODULE_SNAME || "-",
    Status: statusText(r.MODULE_STATUS),
    "Entry Date": fmtDate(r.ENTRY_DATE),
  }));

  const runExport = async (type: "copy" | "excel" | "csv" | "pdf") => {
    setShowExport(false);
    if (exportData.length === 0) return toast.warning("No data to export");

    try {
      if (type === "copy") {
        await exportCopy(exportData);
        toast.success("Copied to clipboard");
      } else if (type === "excel") exportExcel(exportData, "domain-jobs.xlsx");
      else if (type === "csv") exportCSV(exportData, "domain-jobs.csv");
      else exportPDF(exportData, "domain-jobs.pdf", "Domain Jobs");
    } catch (error) {
      console.error("Export failed:", error);
      toast.error("Export failed");
    }
  };

  // ---------- Modal / form ----------

  const resetForm = () => {
    setFormData({
      PROJECT_ID: selectedProjectId,
      MODULE_ID: 0,
      MODULE_NAME: "",
      MODULE_SNAME: "",
      LIVE_TAG: "Y",
    });
  };

  const handleOpenAdd = () => {
    if (selectedProjectId === 0) {
      toast.error("Please select a domain first");
      return;
    }
    resetForm();
    setEditingRow(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (row: PrjmoduleResponse) => {
    setEditingRow(row);
    setFormData({
      PROJECT_ID: row.PROJECT_ID,
      MODULE_ID: row.MODULE_ID,
      MODULE_NAME: row.MODULE_NAME,
      MODULE_SNAME: row.MODULE_SNAME || "",
      LIVE_TAG: row.MODULE_STATUS,
    });
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingRow(null);
    resetForm();
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLSelectElement | HTMLInputElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: ["PROJECT_ID", "MODULE_ID"].includes(name) ? Number(value) : value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const moduleName = formData.MODULE_NAME.trim();
    const moduleSname = formData.MODULE_SNAME.trim();

    if (formData.PROJECT_ID <= 0) {
      toast.error("Please select a domain from the toolbar above the table");
      return;
    }
    if (editingRow && (formData.MODULE_ID <= 0 || formData.MODULE_ID > 99999)) {
      toast.error("Invalid Job ID");
      return;
    }
    if (!moduleName) {
      toast.error("Job Name is required");
      return;
    }
    if (!moduleSname) {
      toast.error("Job Short Name is required");
      return;
    }

    setSaving(true);
    try {
      if (editingRow) {
        await updatePrjmodule({
          INST_ID: selectedinstId,
          DIV_ID: DEFAULT_DIV_ID,
          PROJECT_ID: formData.PROJECT_ID,
          MODULE_ID: formData.MODULE_ID,
          MODULE_NAME: moduleName,
          MODULE_SNAME: moduleSname,
          LIVE_TAG: formData.LIVE_TAG,
          UPDATED_USER_ID: CURRENT_USER_ID,
        });
        toast.success("Domain job updated successfully");
      } else {
        await insertPrjmodule({
          INST_ID: selectedinstId,
          DIV_ID: DEFAULT_DIV_ID,
          PROJECT_ID: formData.PROJECT_ID,
          MODULE_NAME: moduleName,
          MODULE_SNAME: moduleSname,
          LIVE_TAG: formData.LIVE_TAG,
          USER_ID: CURRENT_USER_ID,
        } as any);
        toast.success("Domain job added successfully");
      }

      handleCloseModal();
      fetchRows(formData.PROJECT_ID);
    } catch (error: any) {
      toast.error(error.message || "An error occurred while saving.");
    } finally {
      setSaving(false);
    }
  };

  // Soft delete - sets MODULE_STATUS to 'N'
  const askDelete = (row: PrjmoduleResponse) => {
    setConfirm({
      title: "Deactivate module?",
      message: `This will mark "${row.MODULE_NAME}" as inactive. Existing data is preserved.`,
      confirmLabel: "Deactivate",
      danger: true,
      onConfirm: () => handleDelete(row),
    });
  };

  const handleDelete = async (row: PrjmoduleResponse) => {
    setSaving(true);
    try {
      await deletePrjmodule({
        INST_ID: row.INST_ID,
        DIV_ID: row.DIV_ID,
        PROJECT_ID: row.PROJECT_ID,
        MODULE_ID: row.MODULE_ID,
        UPDATED_USER_ID: CURRENT_USER_ID,
      });
      toast.success("Domain job deactivated successfully");
      fetchRows(row.PROJECT_ID);
    } catch (error: any) {
      toast.error(error.message || "Failed to deactivate domain job.");
    } finally {
      setSaving(false);
    }
  };

  // ---------- Table columns ----------

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "Y":
        return <span className={badge.green}>Live</span>;
      case "N":
        return <span className={badge.red}>Inactive</span>;
      default:
        return <span className={badge.gray}>{status}</span>;
    }
  };

  const moduleCols: ColumnDef<PrjmoduleResponse>[] = [
    { label: "Jobs ID", key: "MODULE_ID", sortable: true, priority: 1 },
    {
      label: "Domain Name",
      key: "PROJECT_ID",
      sortable: true,
      priority: 2,
      render: (r) => <span className="font-semibold text-slate-800">{projectName(r.PROJECT_ID)}</span>,
    },
    {
      label: "Jobs Name",
      key: "MODULE_NAME",
      sortable: true,
      priority: 3,
      align: "left",
      render: (r) => <span className="inline-block min-w-[140px] break-words">{r.MODULE_NAME}</span>,
    },
    { label: "Short Name", key: "MODULE_SNAME", sortable: true, priority: 4, render: (r) => r.MODULE_SNAME || "-" },
    { label: "Status", key: "MODULE_STATUS", sortable: true, priority: 5, render: (r) => getStatusBadge(r.MODULE_STATUS) },
    {
      label: "Entry Date",
      key: "ENTRY_DATE",
      sortable: true,
      priority: 6,
      render: (r) => <span className="whitespace-nowrap">{fmtDate(r.ENTRY_DATE)}</span>,
    },
    {
      label: "Actions",
      key: "action",
      sortable: false,
      priority: 7,
      align: "center",
      render: (r) => (
        <div className="flex justify-center gap-1.5">
          <button
            type="button"
            onClick={() => handleOpenEdit(r)}
            className={`${cls.btnPrimary} ${cls.btnSm}`}
            disabled={saving}
          >
            <Pencil size={14} className="mr-[5px]" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => askDelete(r)}
            className={`${cls.btnDanger} ${cls.btnSm}`}
            disabled={saving || r.MODULE_STATUS === "N"}
          >
            <Trash2 size={14} className="mr-[5px]" />
            {r.MODULE_STATUS === "N" ? "Inactive" : "Deactivate"}
          </button>
        </div>
      ),
    },
  ];

  // ---------- Render ----------

  const noProject = selectedProjectId === 0;

  return (
    <>
      {saving && (
        <div className="fixed inset-0 z-[8000] flex items-center justify-center bg-slate-900/25">
          <div className="h-10 w-10 rounded-full border-4 border-[#24a7f8] border-t-transparent animate-spin" />
        </div>
      )}

      <div className="px-3 sm:px-5 pb-5">
        <div className={cls.panel}>
          <div className={cls.panelHead}>
            <div className={cls.panelTitle}></div>

            <div className="flex items-center gap-2.5">
              <div className="relative" ref={exportRef}>
                <button
                  type="button"
                  className={cls.btnOutline}
                  onClick={() => setShowExport((v) => !v)}
                >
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
              {selectedProjectId !== 0 && (
                <button type="button" onClick={handleOpenAdd} className={cls.btnPrimary}>
                  <Plus size={14} className="mr-[5px]" />
                  Add Job
                </button>
              )}
            </div>
          </div>

          {/* ── Filters: Institution / Project / Status ── */}
          <div className="px-3 sm:px-4 pt-3 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3">
            <div className="flex items-center gap-2 w-full sm:w-auto h-[38px] rounded-md border border-gray-300 bg-white px-2.5 sm:pl-3 sm:pr-2">
              <span className="text-sm text-slate-700 font-semibold whitespace-nowrap shrink-0">
                Institution
              </span>
              <span className="text-gray-300 hidden sm:inline">|</span>
              <div className="relative flex items-center flex-1 min-w-0">
                <select
                  value={selectedinstId}
                  onChange={handleInstitutionChange}
                  className="appearance-none bg-transparent border-none text-sm text-slate-700 font-medium pr-6 py-0 focus:outline-none focus:ring-0 cursor-pointer w-full truncate"
                >
                  <option value="0">Select Institution</option>
                  {insts.map((p) => (
                    <option key={p.inst_id} value={p.inst_id}>
                      {p.comp_name_display}
                    </option>
                  ))}
                </select>
                <ChevronDown size={14} className="absolute right-0 text-gray-400 pointer-events-none" />
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto h-[38px] rounded-md border border-gray-300 bg-white px-2.5 sm:pl-3 sm:pr-2">
              <span className="text-sm text-slate-700 font-semibold whitespace-nowrap shrink-0">
                Domain
              </span>
              <span className="text-gray-300 hidden sm:inline">|</span>
              <div className="relative flex items-center flex-1 min-w-0">
                <select
                  value={selectedProjectId}
                  onChange={(e) =>
                    setSelectedProjectId(e.target.value === "" ? 0 : Number(e.target.value))
                  }
                  className="appearance-none bg-transparent border-none text-sm text-slate-700 font-medium pr-6 py-0 focus:outline-none focus:ring-0 cursor-pointer w-full truncate"
                >
                  <option value="0">Select Domain</option>
                  {projects.map((p) => (
                    <option key={p.project_id} value={p.project_id}>
                      {p.project_name}
                    </option>
                  ))}
                </select>
                <ChevronDown size={14} className="absolute right-0 text-gray-400 pointer-events-none" />
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto h-[38px] rounded-md border border-gray-300 bg-white px-2.5 sm:pl-3 sm:pr-2">
              <span className="text-sm text-slate-700 font-semibold whitespace-nowrap shrink-0">
                Status
              </span>
              <span className="text-gray-300 hidden sm:inline">|</span>
              <div className="relative flex items-center flex-1 min-w-0">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="appearance-none bg-transparent border-none text-sm text-slate-700 font-medium pr-6 py-0 focus:outline-none focus:ring-0 cursor-pointer w-full truncate"
                >
                  <option value="">All</option>
                  <option value="Y">Live</option>
                  <option value="N">Inactive</option>
                </select>
                <ChevronDown size={14} className="absolute right-0 text-gray-400 pointer-events-none" />
              </div>
            </div>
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

            <div className="w-full sm:w-[260px]">
              <input
                className={`${cls.control} w-full`}
                type="text"
                placeholder="Search Modules"
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
              />
            </div>
          </div>

          {/* ── Table ── */}
          <div className={cls.table}>
            {noProject ? (
              <div className="p-5 text-center text-sm opacity-70">
                Select a domain to view its jobs.
              </div>
            ) : loading ? (
              <div className="p-5 text-center text-sm opacity-70">Loading…</div>
            ) : (
              <CommonDataTable<PrjmoduleResponse>
                autoFit
                columns={moduleCols}
                data={paginatedRows}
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

      {/* ── Add / edit module modal ── */}
      {isModalOpen && (
        <Modal
          title={editingRow ? "Edit Job" : "Add Job"}
          dismissOnBackdrop={false}
          onClose={handleCloseModal}
        >
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className={cls.field}>
              <label htmlFor="pm-inst" className={cls.label}>
                Institution
              </label>
              <select id="pm-inst" value={selectedinstId} className={cls.input} disabled>
                <option value={0}>Select Institution</option>
                {insts.map((p) => (
                  <option key={p.inst_id} value={p.inst_id}>
                    {p.comp_name_display}
                  </option>
                ))}
              </select>
            </div>

            <div className={cls.field}>
              <label htmlFor="pm-project" className={cls.label}>
                Domain Name
              </label>
              <select
                id="pm-project"
                name="PROJECT_ID"
                value={formData.PROJECT_ID}
                onChange={handleChange}
                className={cls.input}
                disabled
              >
                <option value={0}>Select Domain</option>
                {projects.map((p) => (
                  <option key={p.project_id} value={p.project_id}>
                    {p.project_name}
                  </option>
                ))}
              </select>
            </div>

            <div className={cls.grid2}>
              <div className={cls.field}>
                <label htmlFor="pm-name" className={cls.label}>
                  Job Name *
                </label>
                <input
                  id="pm-name"
                  type="text"
                  name="MODULE_NAME"
                  maxLength={150}
                  value={formData.MODULE_NAME}
                  onChange={handleChange}
                  className={cls.input}
                  required
                />
              </div>

              <div className={cls.field}>
                <label htmlFor="pm-sname" className={cls.label}>
                  Job Short Name *
                </label>
                <input
                  id="pm-sname"
                  type="text"
                  name="MODULE_SNAME"
                  maxLength={30}
                  value={formData.MODULE_SNAME}
                  onChange={handleChange}
                  className={cls.input}
                  required
                />
              </div>
            </div>

            <div className={cls.field}>
              <label htmlFor="pm-status" className={cls.label}>
                Status
              </label>
              <select
                id="pm-status"
                name="LIVE_TAG"
                value={formData.LIVE_TAG}
                onChange={handleChange}
                className={cls.input}
              >
                <option value="Y">Live</option>
                <option value="N">Inactive (Soft Delete)</option>
              </select>
            </div>

            <div className={`${cls.modalActions} border-t border-[#e3e6ea] pt-3`}>
              <button
                type="button"
                onClick={handleCloseModal}
                className={cls.btnCancel}
                disabled={saving}
              >
                Cancel
              </button>
              <button type="submit" className={cls.btnPrimary} disabled={saving}>
                {saving ? "Saving…" : editingRow ? "Update" : "Save"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ── Confirm modal ── */}
      {confirm && (
        <Modal small elevated title={confirm.title} onClose={() => setConfirm(null)}>
          <p className="mb-4 text-sm text-gray-700">{confirm.message}</p>
          <div className={cls.modalActions}>
            <button className={cls.btnCancel} onClick={() => setConfirm(null)}>
              Cancel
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

export default Prjmodule;