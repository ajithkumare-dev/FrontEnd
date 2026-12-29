import React, { useEffect, useState } from "react";
import { exportCopy, exportCSV, exportExcel, exportPDF } from "../../utils/exportUtils";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "react-toastify";
import { useLocation } from "react-router-dom";
import CommonDataTable, { type ColumnDef } from "../../components/Table/CommonDataTable";
import { Modal, cls, inputCls } from "../../components/TaskAssignment/taskUi";
import { fetchInstitutionList, type InstitutionData } from "../../api/loginApiServices";
import { fetchProjectList, type ProjectItem } from "../../api/ProjectApiService";
import { getPrjmodule, type PrjmoduleResponse } from "../../api/ModuleApiService";
import { type StaffDetailsRow } from "../../api/TransactionApiService";
import {
  listDomainTaskMapping, saveDomainTaskMapping, deleteDomainTaskMapping, fetchMappingStaff, type MappingRow,
} from "../../api/DomainTaskMappingApiService";

const DIV_ID = 1;

type Group = Omit<MappingRow, "STAFF_ID"> & { staff: string[] };
type Form = { projectId: number; moduleId: number; staff: string[]; editing: boolean };

const DomainTaskMapping: React.FC = () => {
  const location = useLocation();
  const path = location.pathname.replace("/", "");
  const [instId, setInstId] = useState(() => Number(sessionStorage.getItem("inst_id") || 1));
  const [insts, setInsts] = useState<InstitutionData[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [modules, setModules] = useState<PrjmoduleResponse[]>([]);
  const [staffList, setStaffList] = useState<StaffDetailsRow[]>([]);
  const [rows, setRows] = useState<MappingRow[]>([]);
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState(new Set<number>());
  const [form, setForm] = useState<Form | null>(null);
  const [term, setTerm] = useState("");
  const [removing, setRemoving] = useState<Group | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      setRows(await listDomainTaskMapping({ INST_ID: instId, DIV_ID }));
    } catch (e: any) {
      setRows([]);
      toast.error(e.message || "Could not load mappings");
    }
  };

  const loadStaff = async () => {
    try {
      setStaffList(await fetchMappingStaff({ INST_ID: instId, DIV_ID }));
    } catch (e: any) {
      setStaffList([]);
      toast.error(e.message || "Could not load employees");
    }
  };

  useEffect(() => {
    fetchInstitutionList(path, 0)
      .then((r) => setInsts(r.status === 200 ? r.data : []))
      .catch(() => setInsts([]));
  }, [path]);

  useEffect(() => {
    setRows([]);
    setProjects([]);
    setStaffList([]);
    if (!instId) return;
    load();
    fetchProjectList({ inst_id: instId, div_id: DIV_ID }).then(setProjects);
    loadStaff();
  }, [instId]);

  useEffect(() => {
    setModules([]);
    if (form?.projectId)
      getPrjmodule({ INST_ID: instId, DIV_ID, PROJECT_ID: form.projectId }).then(setModules);
  }, [instId, form?.projectId]);

  const label = (id: string) => {
    const s = staffList.find((x) => x.Staff_Id === id);
    return s ? `${s.Staff_Name}(${id})` : id;
  };

  const groups = Object.values(
    rows.reduce<Record<string, Group>>((acc, r) => {
      const g = (acc[`${r.PROJECT_ID}-${r.MODULE_ID}`] ??= { ...r, staff: [] });
      g.staff.push(r.STAFF_ID);
      return acc;
    }, {}),
  );
  const shown = groups.filter((g) =>
    `${g.PROJECT_NAME} ${g.MODULE_NAME} ${g.staff.map(label).join(" ")}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );

  const [perPage, setPerPage] = useState(25);
  const [currentPage, setCurrentPage] = useState(1);
  const [sort, setSort] = useState<{ key: string | null; direction: "asc" | "desc" }>({ key: null, direction: "asc" });
  const [showExport, setShowExport] = useState(false);

  const sortValue = (g: Group) =>
    sort.key === "staff" ? g.staff.map(label).join(", ")
      : sort.key === "MODULE_NAME" ? g.MODULE_NAME : g.PROJECT_NAME;
  const sorted = sort.key
    ? [...shown].sort((a, b) => sortValue(a).localeCompare(sortValue(b)) * (sort.direction === "asc" ? 1 : -1))
    : shown;
  const totalPages = Math.ceil(sorted.length / perPage) || 1;
  const page = Math.min(currentPage, totalPages);
  const start = (page - 1) * perPage;

  useEffect(() => setCurrentPage(1), [search, perPage, instId]);
  useEffect(() => setExpanded(new Set()), [rows, search, perPage, currentPage, sort]);

  const runExport = async (type: "copy" | "excel" | "csv" | "pdf") => {
    setShowExport(false);
    const data = sorted.map((g) => ({
      "Domain Name": g.PROJECT_NAME,
      "Jobs Name": g.MODULE_NAME,
      Employees: g.staff.map(label).join(", "),
    }));
    if (!data.length) return toast.warning("No data to export");
    try {
      if (type === "copy") {
        await exportCopy(data);
        toast.success("Copied to clipboard");
      } else if (type === "excel") exportExcel(data, "domain-mapping.xlsx");
      else if (type === "csv") exportCSV(data, "domain-mapping.csv");
      else exportPDF(data, "domain-mapping.pdf", "Domain Task Mapping");
    } catch {
      toast.error("Export failed");
    }
  };

  const outline =
    "h-[34px] rounded-md border border-gray-300 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-gray-50 disabled:opacity-50";

  const open = (g?: Group) => {
    setTerm("");
    loadStaff();
    setForm(
      g
        ? { projectId: g.PROJECT_ID, moduleId: g.MODULE_ID, staff: g.staff, editing: true }
        : { projectId: 0, moduleId: 0, staff: [], editing: false },
    );
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    if (!form.projectId || !form.moduleId || !form.staff.length)
      return toast.error("Select a domain, a job and at least one employee");
    setSaving(true);
    const res = await saveDomainTaskMapping({
      INST_ID: instId, DIV_ID, PROJECT_ID: form.projectId, MODULE_ID: form.moduleId,
      STAFF_IDS: form.staff, USER_ID: sessionStorage.getItem("StaffId") ?? "",
    });
    setSaving(false);
    if (!res.ok) return toast.error(res.message);
    toast.success(res.message);
    setForm(null);
    load();
  };

  const remove = async () => {
    if (!removing) return;
    const res = await deleteDomainTaskMapping({
      INST_ID: instId, DIV_ID, PROJECT_ID: removing.PROJECT_ID, MODULE_ID: removing.MODULE_ID,
      USER_ID: sessionStorage.getItem("StaffId") ?? "",
    });
    setRemoving(null);
    if (!res.ok) return toast.error(res.message);
    toast.success(res.message);
    load();
  };

  const columns: ColumnDef<Group>[] = [
    { label: "Domain Name", key: "PROJECT_NAME", sortable: true, priority: 1, align: "left" },
    { label: "Jobs Name", key: "MODULE_NAME", sortable: true, priority: 2, align: "left" },
    {
      label: "Employees", key: "staff", sortable: true, priority: 3, align: "left",
      render: (g) => g.staff.map(label).join(", "),
    },
    {
      label: "Action", key: "action", sortable: false, priority: 4, align: "center",
      render: (g) => (
        <div className="flex justify-center gap-1">
          <button type="button" aria-label="Edit" className={`${cls.btnPrimary} ${cls.btnSm}`} onClick={() => open(g)}>
            <Pencil size={14} className="mr-[5px]" /> Edit
          </button>
          <button type="button" aria-label="Delete" className={`${cls.btnDanger} ${cls.btnSm}`} onClick={() => setRemoving(g)}>
            <Trash2 size={14} className="mr-[5px]" /> Delete
          </button>
        </div>
      ),
    },
  ];

  const matches = staffList.filter((s) =>
    `${s.Staff_Name} ${s.Staff_Id} ${s.DESIG_NAME ?? ""}`
      .toLowerCase()
      .includes(term.trim().toLowerCase()),
  );

  const toggleStaff = (id: string) =>
    setForm((f) =>
      f && {
        ...f,
        staff: f.staff.includes(id) ? f.staff.filter((x) => x !== id) : [...f.staff, id],
      },
    );

  return (
    <div className="px-3 sm:px-5 pb-5">
      <div className="mt-2.5 rounded-[14px] bg-white shadow-[0_10px_25px_rgba(0,0,0,0.08)]">
        <div className="flex justify-end gap-2.5 border-b border-[#e3e6ea] px-4 py-3.5">
          <div className="relative">
            <button type="button" className={`${outline} min-w-[120px]`} onClick={() => setShowExport((v) => !v)}>
              Export
            </button>
            {showExport && (
              <div className="absolute right-0 top-full z-20 mt-1 w-32 rounded-md border border-gray-200 bg-white py-1 shadow-lg">
                {(["copy", "excel", "csv", "pdf"] as const).map((t) => (
                  <button key={t} type="button" onClick={() => runExport(t)}
                    className="block w-full px-3 py-1.5 text-left text-sm text-slate-700 hover:bg-gray-100">
                    {{ copy: "Copy", excel: "Excel", csv: "CSV", pdf: "PDF" }[t]}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button type="button" className={cls.btnPrimary} disabled={!instId} onClick={() => open()}>
            <Plus size={14} className="mr-[5px]" /> Add Mapping
          </button>
        </div>

        <div className="px-3 pt-3 sm:px-4">
          <label className="flex h-[38px] w-full items-center gap-2 rounded-md border border-gray-300 px-3 text-sm text-slate-700 sm:w-[448px]">
            <span className="font-semibold">Institution</span>
            <span className="text-gray-300">|</span>
            <select value={instId} className="min-w-0 flex-1 border-none bg-transparent font-medium focus:outline-none"
              onChange={(e) => {
                setInstId(Number(e.target.value));
                sessionStorage.setItem("inst_id", e.target.value);
              }}>
              <option value={0}>Select Institution</option>
              {insts.map((i) => <option key={i.inst_id} value={i.inst_id}>{i.comp_name_display}</option>)}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-3 sm:px-4">
          <label className="flex items-center gap-2 text-sm text-slate-700">
            Show
            <select className={`${outline} !px-2`} value={perPage} onChange={(e) => setPerPage(Number(e.target.value))}>
              {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            entries
          </label>
          <input aria-label="Search mappings" placeholder="Search mappings" value={search}
            onChange={(e) => setSearch(e.target.value)} className={`${inputCls()} sm:!w-[260px]`} />
        </div>

        <div className="pb-1 [&_table]:border-collapse [&_table]:text-sm [&_th]:border [&_th]:border-[#e3e6ea] [&_th]:bg-[#e3f0ff] [&_th]:px-2.5 [&_th]:py-2.5 [&_th]:font-semibold [&_th]:text-slate-700 [&_td]:border [&_td]:border-[#e3e6ea] [&_td]:px-2.5 [&_td]:py-2 [&_td]:align-middle [&_tbody_tr:hover]:bg-[#fafbfc]">
          <CommonDataTable<Group>
            autoFit columns={columns} data={sorted.slice(start, start + perPage)} startIndex={start}
            sortConfig={sort}
            onSort={(key) =>
              setSort((p) => ({ key, direction: p.key === key && p.direction === "asc" ? "desc" : "asc" }))
            }
            expandedRows={expanded}
            onToggleRow={(i) =>
              setExpanded((prev) => {
                const next = new Set(prev);
                next.has(i) ? next.delete(i) : next.add(i);
                return next;
              })
            }
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e3e6ea] px-3 py-3 text-sm text-slate-700 sm:px-4">
          <span>
            Showing {sorted.length ? start + 1 : 0} to {Math.min(start + perPage, sorted.length)} of {sorted.length}
          </span>
          <div className="flex items-center gap-3">
            <button type="button" className={outline} disabled={page === 1} onClick={() => setCurrentPage(page - 1)}>Prev</button>
            <span>Page {page} / {totalPages}</span>
            <button type="button" className={outline} disabled={page >= totalPages} onClick={() => setCurrentPage(page + 1)}>Next</button>
          </div>
        </div>
      </div>

      {form && (
        <Modal title={form.editing ? "Edit Mapping" : "Add Mapping"} dismissOnBackdrop={false} onClose={() => setForm(null)}>
          <form onSubmit={save} className="space-y-3">
            <label className={cls.field}>
              <span className={cls.label}>Domain *</span>
              <select className={inputCls()} disabled={form.editing} value={form.projectId}
                onChange={(e) => setForm({ ...form, projectId: Number(e.target.value), moduleId: 0, staff: [] })}>
                <option value={0}>Select Domain</option>
                {projects.map((p) => <option key={p.project_id} value={p.project_id}>{p.project_name}</option>)}
              </select>
            </label>
            <label className={cls.field}>
              <span className={cls.label}>Job *</span>
              <select className={inputCls()} disabled={form.editing || !form.projectId} value={form.moduleId}
                onChange={(e) => {
                  const moduleId = Number(e.target.value);
                  // show who is already mapped, so saving does not drop them
                  const staff = rows
                    .filter((r) => r.PROJECT_ID === form.projectId && r.MODULE_ID === moduleId)
                    .map((r) => r.STAFF_ID);
                  setForm({ ...form, moduleId, staff });
                }}>
                <option value={0}>Select Job</option>
                {modules.map((m) => <option key={m.MODULE_ID} value={m.MODULE_ID}>{m.MODULE_NAME}</option>)}
              </select>
            </label>
            <div className={cls.field}>
              <span className={cls.label}>Employees *</span>
              <input aria-label="Search employee" placeholder="Search name, id or designation" value={term}
                onChange={(e) => setTerm(e.target.value)} className={inputCls()} />
              {!form.moduleId && (
                <span className="text-xs text-gray-500">Select a domain and job to tick employees.</span>
              )}
              <ul className="max-h-56 overflow-y-auto rounded-md border border-gray-200">
                {matches.length === 0 && <li className="px-3 py-2 text-sm text-gray-500">No employees found</li>}
                {matches.slice(0, 100).map((s) => (
                  <li key={s.Staff_Id} className="border-b border-gray-100">
                    <label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-[#e6f1fe]">
                      <input type="checkbox" disabled={!form.moduleId}
                        checked={form.staff.includes(s.Staff_Id)} onChange={() => toggleStaff(s.Staff_Id)} />
                      <span className="text-sm">
                        <span className="block font-medium">{s.Staff_Id} - {s.DESIG_NAME}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              {matches.length > 100 && (
                <span className="text-xs text-gray-500">
                  Showing 100 of {matches.length}. Search to narrow the list.
                </span>
              )}
              <div className="flex flex-wrap gap-1.5">
                {form.staff.map((id) => (
                  <button key={id} type="button" aria-label={`Remove ${label(id)}`}
                    className="inline-flex items-center gap-1 rounded-full border border-gray-300 px-3 py-1 text-sm"
                    onClick={() => setForm({ ...form, staff: form.staff.filter((x) => x !== id) })}>
                    {label(id)} <X size={13} />
                  </button>
                ))}
              </div>
            </div>
            <div className={cls.modalActions}>
              <button type="button" className={cls.btnCancel} onClick={() => setForm(null)}>Cancel</button>
              <button type="submit" className={cls.btnPrimary} disabled={saving}>
                {saving ? "Saving…" : "Save Mapping"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {removing && (
        <Modal size="sm" title="Delete mapping?" onClose={() => setRemoving(null)}>
          <p className="mb-4 text-sm">
            Remove all employees mapped to {removing.PROJECT_NAME}, {removing.MODULE_NAME}?
          </p>
          <div className={cls.modalActions}>
            <button type="button" className={cls.btnCancel} onClick={() => setRemoving(null)}>Cancel</button>
            <button type="button" className={cls.btnDangerSolid} onClick={remove}>Delete mapping</button>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default DomainTaskMapping;