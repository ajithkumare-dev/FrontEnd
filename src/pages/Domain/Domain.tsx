import React, { useEffect, useMemo, useState, useRef } from "react";
import { useLocation } from "react-router-dom";
import { ChevronDown, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "react-toastify";
import CommonDataTable, { type ColumnDef,} from "../../components/Table/CommonDataTable";

import { exportCopy, exportCSV, exportExcel, exportPDF,} from "../../utils/exportUtils";
import {
  fetchInstitutionList,
  type InstitutionData,
} from "../../api/loginApiServices";
import {
  deleteDomain,
  fetchDomain,
  fetchDomainList,
  insertDomain,
  updateDomain,
  type DomainItem,
} from "../../api/DomainApiService";

const CURRENT_USER_ID = sessionStorage.getItem("StaffId") ?? "";
const DEFAULT_DIV_ID = 1;

// ─── Shared look & feel (matches TaskAssignment / TimeSheet / Prjmodule) ──────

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
  btnSm: "!min-w-0 !h-[35px] !px-2 !text-xs",

  label: "block text-sm font-semibold text-gray-700",
  input:
    "w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-sm text-gray-800 " +
    "focus:outline-none focus:border-[#24a7f8] focus:ring-1 focus:ring-[#24a7f8] disabled:bg-gray-100 disabled:cursor-not-allowed",
  textarea:
    "w-full min-h-[72px] resize-y rounded-md border border-gray-300 px-2.5 py-2 text-sm text-gray-800 " +
    "focus:outline-none focus:border-[#24a7f8] focus:ring-1 focus:ring-[#24a7f8]",
  field: "flex flex-col gap-1",
  grid2: "grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3",

  panel: "bg-white rounded-[14px] shadow-[0_10px_25px_rgba(0,0,0,0.08)] mt-2.5",
  panelHead:
    "flex flex-wrap gap-3 justify-between items-center px-4 py-3.5 border-b border-[#e3e6ea]",
  panelTitle: "text-[15px] font-semibold text-slate-700",

  btnOutline: `${btnBase} bg-white text-slate-700 border border-gray-300 hover:bg-gray-50`,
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
};

// ─── Modal (matches taskUi.Modal) ──────────────────────────────────────────────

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

  const width = small ? "max-w-[420px]" : "max-w-[600px]";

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

// ─── Helpers ──────────────────────────────────────────────────────────────────

const emptyForm = () => ({
  domain_id: 0,
  domain_name: "",
  domain_sname: "",
  domain_manager_id: CURRENT_USER_ID,
  start_date: "",
  domain_status: "Y",
  remarks: "",
});

const toDateOnly = (value?: string | null) => (value ? value.slice(0, 10) : "");
const fmtDate = (value?: string | null) =>
  value ? value.slice(0, 10).split("-").reverse().join("-") : "-";

const statusText = (d: DomainItem) => {
  if (d.live_tag === "N") return "Deleted";
  return d.domain_status === "Y" ? "Active" : "Inactive";
};

type SortKey =
  | "domain_id"
  | "domain_name"
  | "domain_sname"
  | "domain_manager_id"
  | "start_date"
  | "domain_status"
  | "remarks";

type ConfirmState = {
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void | Promise<void>;
} | null;

// ─── Page ──────────────────────────────────────────────────────────────────────

const Domain: React.FC = () => {
  const [insts, setInsts] = useState<InstitutionData[]>([]);
  const [selectedinstId, setSelectedinstId] = useState(() => {
    const savedInstId = sessionStorage.getItem("inst_id");
    return savedInstId ? Number(savedInstId) : 1;
  });

  const [domains, setDomains] = useState<DomainItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // filters
  const [statusFilter, setStatusFilter] = useState("");
  const [showDeleted, setShowDeleted] = useState(false);

  // table
  const [tableSearch, setTableSearch] = useState("");
  const [entriesPerPage, setEntriesPerPage] = useState(25);
  const [currentPage, setCurrentPage] = useState(1);
  const [sortConfig, setSortConfig] = useState<{
    key: SortKey | null;
    direction: "asc" | "desc";
  }>({ key: null, direction: "asc" });
  const [expandedRows, setExpandedRows] = useState(new Set<number>());

  // export
  const [showExport, setShowExport] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);

  // modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDomain, setEditingDomain] = useState<DomainItem | null>(null);
  const [formData, setFormData] = useState(emptyForm());

  // confirm
  const [confirm, setConfirm] = useState<ConfirmState>(null);

  const location = useLocation();
  //const path = location.pathname.replace("/", "");
  const path = "project";

  // ─── Institutions ────────────────────────────────────────────────────────────

  useEffect(() => {
    loadInstitutions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadInstitutions = async () => {
    try {
      const response = await fetchInstitutionList(path, 0);

      if (response.status === 200 && response.data.length > 0) {
        setInsts(response.data);

        const instId = sessionStorage.getItem("inst_id");
        if (instId != null) {
          setSelectedinstId(Number(instId));
        } else {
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

  const handleInstitutionChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const instId = e.target.value === "" ? 0 : Number(e.target.value);
    setSelectedinstId(instId);
    sessionStorage.setItem("inst_id", String(instId));
  };

  // ─── Domains ─────────────────────────────────────────────────────────────────

  const loadDomains = async () => {
    setLoading(true);
    try {
      const data = await fetchDomainList({
        inst_id: selectedinstId,
        div_id: DEFAULT_DIV_ID,
        domain_status: statusFilter || undefined,
        include_inactive: showDeleted,
      });
      setDomains(data || []);
    } catch (error) {
      console.error("Failed to load domains:", error);
      setDomains([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedinstId !== 0) loadDomains();
    else setDomains([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedinstId, statusFilter, showDeleted]);

  // ─── Search / Sort / Pagination ──────────────────────────────────────────────

  const filteredDomains = useMemo(() => {
    const search = tableSearch.trim().toLowerCase();
    if (!search) return domains;

    return domains.filter((d) =>
      [
        d.domain_id,
        d.domain_name,
        d.domain_sname,
        d.domain_manager_id,
        fmtDate(d.start_date),
        statusText(d),
        d.remarks,
      ]
        .join(" ")
        .toLowerCase()
        .includes(search),
    );
  }, [domains, tableSearch]);

  const sortedDomains = useMemo(() => {
    const key = sortConfig.key;
    if (!key) return filteredDomains;

    const direction = sortConfig.direction === "asc" ? 1 : -1;
    const value = (d: DomainItem) =>
      key === "domain_status" ? statusText(d) : String(d[key] ?? "");

    return [...filteredDomains].sort(
      (a, b) =>
        value(a).localeCompare(value(b), undefined, { numeric: true }) * direction,
    );
  }, [filteredDomains, sortConfig]);

  const totalEntries = sortedDomains.length;
  const totalPages = Math.ceil(totalEntries / entriesPerPage) || 1;
  const page = Math.min(currentPage, totalPages); // stays valid after a delete
  const startIndex = (page - 1) * entriesPerPage;
  const endIndex = startIndex + entriesPerPage;
  const paginatedDomains = sortedDomains.slice(startIndex, endIndex);

  useEffect(() => {
    setCurrentPage(1);
  }, [tableSearch, entriesPerPage, selectedinstId, statusFilter, showDeleted]);

  // expanded rows are tracked by index, so close them when the rows change
  useEffect(() => {
    setExpandedRows(new Set());
  }, [domains, tableSearch, entriesPerPage, currentPage, sortConfig]);

  const handleSort = (key: string) => {
    setSortConfig((prev) => ({
      key: key as SortKey,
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

  // ─── Export ──────────────────────────────────────────────────────────────────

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
  const exportData = sortedDomains.map((d) => ({
    ID: d.domain_id,
    "Domain Name": d.domain_name,
    "Short Name": d.domain_sname || "-",
    Manager: d.domain_manager_id || "-",
    "Start Date": fmtDate(d.start_date),
    Status: statusText(d),
    Remarks: d.remarks || "-",
  }));

  const runExport = async (type: "copy" | "excel" | "csv" | "pdf") => {
    setShowExport(false);
    if (exportData.length === 0) return toast.warning("No data to export");

    try {
      if (type === "copy") {
        await exportCopy(exportData);
        toast.success("Copied to clipboard");
      } else if (type === "excel") exportExcel(exportData, "domains.xlsx");
      else if (type === "csv") exportCSV(exportData, "domains.csv");
      else exportPDF(exportData, "domains.pdf", "Domains");
    } catch (error) {
      console.error("Export failed:", error);
      toast.error("Export failed");
    }
  };

  // ─── Add / Edit ──────────────────────────────────────────────────────────────

  const handleOpenAdd = () => {
    setEditingDomain(null);
    setFormData(emptyForm());
    setIsModalOpen(true);
  };

  const handleOpenEdit = async (d: DomainItem) => {
    const fresh =
      (await fetchDomain(selectedinstId, DEFAULT_DIV_ID, d.domain_id)) ?? d;
    setEditingDomain(fresh);
    setFormData({
      domain_id: fresh.domain_id,
      domain_name: fresh.domain_name,
      domain_sname: fresh.domain_sname || "",
      domain_manager_id: fresh.domain_manager_id || CURRENT_USER_ID,
      start_date: toDateOnly(fresh.start_date),
      domain_status: fresh.domain_status || "Y",
      remarks: fresh.remarks || "",
    });
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingDomain(null);
    setFormData(emptyForm());
  };

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedinstId) return toast.error("Select an institution");
    if (!formData.domain_name.trim())
      return toast.error("Domain name is required");
    if (!formData.domain_sname.trim())
      return toast.error("Domain short name is required");

    const payload = {
      inst_id: selectedinstId,
      div_id: DEFAULT_DIV_ID,
      domain_name: formData.domain_name.trim(),
      domain_sname: formData.domain_sname.trim(),
      domain_manager_id: formData.domain_manager_id.trim(),
      start_date: formData.start_date || null,
      domain_status: formData.domain_status,
      remarks: formData.remarks.trim(),
      user_id: CURRENT_USER_ID,
    };

    setSaving(true);
    const res = editingDomain
      ? await updateDomain({ ...payload, domain_id: editingDomain.domain_id })
      : await insertDomain(payload);
    setSaving(false);

    if (res.ok) {
      toast.success(
        res.message ||
          (editingDomain
            ? "Domain updated successfully."
            : "Domain added successfully.")
      );
      handleCloseModal();
      loadDomains();
    } else {
      toast.error(res.message || "Failed to save domain");
    }
  };

  // ─── Delete (soft delete: live_tag = 'N') ────────────────────────────────────

  const askDelete = (d: DomainItem) => {
    setConfirm({
      title: "Delete domain?",
      message: `This will deactivate "${d.domain_name}". Existing data is preserved.`,
      confirmLabel: "Delete domain",
      danger: true,
      onConfirm: () => handleDelete(d),
    });
  };

  const handleDelete = async (d: DomainItem) => {
    setSaving(true);
    const res = await deleteDomain({
      inst_id: selectedinstId,
      div_id: DEFAULT_DIV_ID,
      domain_id: d.domain_id,
      user_id: CURRENT_USER_ID,
    });
    setSaving(false);

    if (res.ok) {
      toast.success(res.message || "Domain deleted successfully.");
      loadDomains();
    } else {
      toast.error(res.message || "Failed to delete domain");
    }
  };

  // ─── Table columns ───────────────────────────────────────────────────────────

  const statusBadge = (d: DomainItem) => {
    const color =
      d.live_tag === "N" ? badge.gray : d.domain_status === "Y" ? badge.green : badge.yellow;
    return <span className={color}>{statusText(d)}</span>;
  };

  const domainCols: ColumnDef<DomainItem>[] = [
    { label: "ID", key: "domain_id", sortable: true, priority: 2 },
    { label: "Domain Name", key: "domain_name", sortable: true, priority: 1, align: "left" },
    { label: "Short Name", key: "domain_sname", sortable: true, priority: 4, render: (d) => d.domain_sname || "-" },
    { label: "Manager", key: "domain_manager_id", sortable: true, priority: 5, render: (d) => d.domain_manager_id || "-" },
    { label: "Start Date", key: "start_date", sortable: true, priority: 6, render: (d) => fmtDate(d.start_date) },
    { label: "Status", key: "domain_status", sortable: true, priority: 3, render: statusBadge },
    {
      label: "Remarks",
      key: "remarks",
      sortable: true,
      priority: 7,
      align: "left",
      render: (d) => (
        <span className="inline-block max-w-[220px] break-words" title={d.remarks || ""}>
          {d.remarks || "-"}
        </span>
      ),
    },
    {
      label: "Actions",
      key: "action",
      sortable: false,
      priority: 8,
      align: "center",
      render: (d) =>
        d.live_tag === "Y" ? (
          <div className="flex justify-center gap-1.5">
            <button
              type="button"
              onClick={() => handleOpenEdit(d)}
              className={`${cls.btnPrimary} ${cls.btnSm}`}
              disabled={saving}
            >
              <Pencil size={14} className="mr-[5px]" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => askDelete(d)}
              className={`${cls.btnDanger} ${cls.btnSm}`}
              disabled={saving}
            >
              <Trash2 size={14} className="mr-[5px]" />
              Delete
            </button>
          </div>
        ) : (
          <span className="text-gray-400">-</span>
        ),
    },
  ];

  // ─── Render ──────────────────────────────────────────────────────────────────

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
              <button
                type="button"
                onClick={handleOpenAdd}
                disabled={!selectedinstId}
                className={cls.btnPrimary}
              >
                <Plus size={14} className="mr-[5px]" />
                Add Domain
              </button>
            </div>
          </div>

          {/* ── Filters: Institution / Status / Show deleted ── */}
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
                  {insts.map((i) => (
                    <option key={i.inst_id} value={i.inst_id}>
                      {i.comp_name_display}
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
                  <option value="Y">Active</option>
                  <option value="N">Inactive</option>
                </select>
                <ChevronDown size={14} className="absolute right-0 text-gray-400 pointer-events-none" />
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm text-slate-700 font-medium cursor-pointer select-none px-1">
              <input
                type="checkbox"
                checked={showDeleted}
                onChange={(e) => setShowDeleted(e.target.checked)}
                className="w-4 h-4"
              />
              Show deleted
            </label>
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
                placeholder="Search Domain Name"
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
              <CommonDataTable<DomainItem>
                autoFit
                columns={domainCols}
                data={paginatedDomains}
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

      {/* ── Add / edit domain modal ── */}
      {isModalOpen && (
        <Modal
          title={editingDomain ? "Edit Domain" : "Add New Domain"}
          dismissOnBackdrop={false}
          onClose={handleCloseModal}
        >
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className={cls.field}>
              <label htmlFor="dm-inst" className={cls.label}>
                Institution
              </label>
              <select id="dm-inst" value={selectedinstId} className={cls.input} disabled>
                <option value="">Select Institution</option>
                {insts.map((i) => (
                  <option key={i.inst_id} value={i.inst_id}>
                    {i.comp_name_display}
                  </option>
                ))}
              </select>
            </div>

            <div className={cls.grid2}>
              <div className={cls.field}>
                <label htmlFor="dm-name" className={cls.label}>
                  Domain Name *
                </label>
                <input
                  id="dm-name"
                  type="text"
                  name="domain_name"
                  maxLength={200}
                  value={formData.domain_name}
                  onChange={handleChange}
                  className={cls.input}
                  required
                />
              </div>
              <div className={cls.field}>
                <label htmlFor="dm-sname" className={cls.label}>
                  Short Name *
                </label>
                <input
                  id="dm-sname"
                  type="text"
                  name="domain_sname"
                  maxLength={30}
                  value={formData.domain_sname}
                  onChange={handleChange}
                  className={cls.input}
                  required
                />
              </div>
            </div>

            <div className={cls.field}>
              <label htmlFor="dm-manager" className={cls.label}>
                Domain Manager (Staff Id)
              </label>
              <input
                id="dm-manager"
                type="text"
                name="domain_manager_id"
                value={formData.domain_manager_id}
                readOnly
                className={`${cls.input} bg-gray-100 cursor-not-allowed`}
              />
            </div>

            <div className={cls.grid2}>
              <div className={cls.field}>
                <label htmlFor="dm-start" className={cls.label}>
                  Start Date
                </label>
                <input
                  id="dm-start"
                  type="date"
                  name="start_date"
                  value={formData.start_date}
                  onChange={handleChange}
                  className={cls.input}
                />
              </div>
              <div className={cls.field}>
                <label htmlFor="dm-status" className={cls.label}>
                  Status
                </label>
                <select
                  id="dm-status"
                  name="domain_status"
                  value={formData.domain_status}
                  onChange={handleChange}
                  className={cls.input}
                >
                  <option value="Y">Active</option>
                  <option value="N">Inactive</option>
                </select>
              </div>
            </div>

            <div className={cls.field}>
              <label htmlFor="dm-remarks" className={cls.label}>
                Remarks
              </label>
              <textarea
                id="dm-remarks"
                name="remarks"
                maxLength={500}
                value={formData.remarks}
                onChange={handleChange}
                rows={3}
                className={cls.textarea}
              />
              <div className="flex justify-end">
                <span className="text-xs tabular-nums text-gray-400">
                  {formData.remarks.length}/500
                </span>
              </div>
            </div>

            <div className={`${cls.modalActions} border-t border-[#e3e6ea] pt-3`}>
              <button
                type="button"
                onClick={handleCloseModal}
                disabled={saving}
                className={cls.btnCancel}
              >
                Cancel
              </button>
              <button type="submit" disabled={saving} className={cls.btnPrimary}>
                {saving
                  ? "Saving…"
                  : editingDomain
                  ? "Update Domain"
                  : "Save Domain"}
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

export default Domain;