import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useLocation } from "react-router-dom";
import { toast } from "react-toastify";
import {
  fetchInstitutionList,
  type InstitutionData,
} from "../../api/loginApiServices";
import {
  fetchStaffDetails,
  type StaffDetailsRow,
} from "../../api/TransactionApiService";
import Stafffetch from "../../components/StaffDetails/Stafffetch";
import {
  fetchApproverTimesheet,
  type ApprTimesheetRow,
} from "../../api/ApproverTimesheetApiService";

const DEFAULT_DIV_ID = 1;
const MAX_RANGE_DAYS = 93; // same limit as the API

// ─── Helpers ────────────────────────────────────────────────────────────────────

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// dd-mm-yyyy
const fmt = (s?: string) =>
  s ? s.slice(0, 10).split("-").reverse().join("-") : "";

// Name(EmpId)
const staffLabel = (name?: string, id?: string) => `${name ?? ""}(${id ?? ""})`;

const statusBadge = (status?: string) => {
  const base = "px-2 py-1 text-xs font-semibold rounded-full whitespace-nowrap";
  switch (status) {
    case "Verified":
      return `${base} text-green-800 bg-green-100`;
    case "Pending":
      return `${base} text-yellow-800 bg-yellow-100`;
    case "Rejected":
    case "R":
      return `${base} text-red-800 bg-red-100`;
    default:
      return `${base} text-gray-800 bg-gray-100`;
  }
};

const HEADERS = [
  "S.No", "Date", "Employee", "Project", "Module", "Activity",
  "From", "To", "Hours", "Work Done", "Source", "Status", "Remarks",
];

// ─── Page ───────────────────────────────────────────────────────────────────────

const ApproverTimesheet: React.FC = () => {
  const approverId = sessionStorage.getItem("StaffId") ?? "";

  const [insts, setInsts] = useState<InstitutionData[]>([]);
  const [selectedinstId, setSelectedinstId] = useState(() => {
    const savedInstId = sessionStorage.getItem("inst_id");
    return savedInstId ? Number(savedInstId) : 1;
  });

  // filters
  const [fromDate, setFromDate] = useState(todayStr());
  const [toDate, setToDate] = useState(todayStr());
  const [empId, setEmpId] = useState(""); // selected employee ID (sent to the API), "" = everyone
  const [empText, setEmpText] = useState(""); // what the textbox shows
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [staffOpen, setStaffOpen] = useState(false);
  const [staffSearch, setStaffSearch] = useState("");
  const [staffList, setStaffList] = useState<StaffDetailsRow[]>([]);

  // result
  const [rows, setRows] = useState<ApprTimesheetRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  // latest request wins, so a slow older response cannot overwrite a newer one
  const requestId = useRef(0);

  const location = useLocation();
  //const path = location.pathname.replace("/", "");
  const path = "project";

  // ---------- institutions (same behaviour as the Task Assignment page) ----------

  useEffect(() => {
    (async () => {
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
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clearEmployee = () => {
    setEmpId("");
    setEmpText("");
    setSuggestOpen(false);
  };

  const handleInstitutionChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const instId = e.target.value === "" ? 0 : Number(e.target.value);
    setSelectedinstId(instId);
    clearEmployee(); // employees belong to an institution
    sessionStorage.setItem("inst_id", String(instId));
  };

  // ---------- staff list (names + employee suggestions) ----------

  useEffect(() => {
    if (selectedinstId === 0) {
      setStaffList([]);
      return;
    }
    (async () => {
      try {
        setStaffList(await fetchStaffDetails({ INST_ID: selectedinstId, DIV_ID: DEFAULT_DIV_ID }));
      } catch (error) {
        console.error("Failed to load staff list", error);
        setStaffList([]);
      }
    })();
  }, [selectedinstId]);

  const staffNames = useMemo(() => {
    const map = new Map<string, string>();
    staffList.forEach((s) => map.set(s.Staff_Id, s.Staff_Name));
    return map;
  }, [staffList]);

  const empLabel = (id: string) => (staffNames.has(id) ? staffLabel(staffNames.get(id), id) : id);

  const suggestions = useMemo(() => {
    const term = empText.trim().toLowerCase();
    if (!term) return [];
    return staffList
      .filter(
        (s) =>
          s.Staff_Name?.toLowerCase().includes(term) ||
          s.Staff_Id?.toLowerCase().includes(term)
      )
      .slice(0, 8);
  }, [empText, staffList]);

  const selectEmployee = (s: StaffDetailsRow) => {
    setEmpId(s.Staff_Id);
    setEmpText(staffLabel(s.Staff_Name, s.Staff_Id));
    setSuggestOpen(false);
    setStaffOpen(false);
    setStaffSearch("");
  };

  // ---------- load ----------

  const load = async (emp: string) => {
    if (!approverId) return toast.error("User session not found. Please log in again.");
    if (selectedinstId === 0) return toast.error("Select an institution.");
    if (!fromDate || !toDate) return toast.error("Select the from and to dates.");
    if (fromDate > toDate) return toast.error("From date cannot be after To date.");
    if ((Date.parse(toDate) - Date.parse(fromDate)) / 86400000 > MAX_RANGE_DAYS)
      return toast.error(`Choose a range of ${MAX_RANGE_DAYS} days or less.`);

    const req = ++requestId.current;
    setLoading(true);
    try {
      const data = await fetchApproverTimesheet({
        inst_id: selectedinstId,
        div_id: DEFAULT_DIV_ID,
        approver_id: approverId,
        from_date: fromDate,
        to_date: toDate,
        emp_id: emp,
      });
      if (req === requestId.current) {
        setRows(data);
        setSearched(true);
      }
    } catch (error: any) {
      if (req === requestId.current) {
        setRows([]);
        setSearched(true);
        toast.error(error?.message || "Could not load the timesheet.");
      }
    } finally {
      if (req === requestId.current) setLoading(false);
    }
  };

  // today's timesheets of everyone when the page opens or the institution changes
  useEffect(() => {
    if (selectedinstId !== 0) load("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedinstId]);

  const handleSearch = () => {
    // text typed but no employee picked: do not silently show everyone
    if (empText.trim() && !empId) {
      return toast.error("Pick an employee from the list, or clear the box to see everyone.");
    }
    load(empId);
  };

  // ---------- summary ----------

  const totalHours = useMemo(() => rows.reduce((s, r) => s + (Number(r.total_hours) || 0), 0), [rows]);
  const employeeCount = useMemo(() => new Set(rows.map((r) => r.emp_id)).size, [rows]);

  // ---------- render ----------

  return (
    <div className="p-6 w-full mx-auto font-sans">
      {/* Filters */}
      <div className="flex flex-wrap items-end justify-end gap-4 mb-6">
        {/* Institution */}
        <div className="flex items-center gap-2 h-[41px] rounded-lg border border-gray-200 bg-white pl-4 pr-3 shadow-sm">
          <span className="text-sm text-gray-800 font-medium whitespace-nowrap">Institution</span>
          <span className="text-gray-200">|</span>
          <div className="relative flex items-center flex-1">
            <select
              value={selectedinstId}
              onChange={handleInstitutionChange}
              className="appearance-none bg-transparent border-none text-sm text-gray-800 font-medium pr-6 py-0 focus:outline-none focus:ring-0 cursor-pointer"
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

        {/* From / To */}
        <div className="flex items-center gap-2 h-[41px] rounded-lg border border-gray-200 bg-white pl-4 pr-3 shadow-sm">
          <label htmlFor="at-from" className="text-sm text-gray-800 font-medium whitespace-nowrap">From</label>
          <span className="text-gray-200">|</span>
          <input
            id="at-from"
            type="date"
            max={todayStr()}
            value={fromDate}
            onChange={(e) => e.target.value && setFromDate(e.target.value)}
            className="bg-transparent border-none text-sm text-gray-800 font-medium focus:outline-none focus:ring-0"
          />
        </div>
        <div className="flex items-center gap-2 h-[41px] rounded-lg border border-gray-200 bg-white pl-4 pr-3 shadow-sm">
          <label htmlFor="at-to" className="text-sm text-gray-800 font-medium whitespace-nowrap">To</label>
          <span className="text-gray-200">|</span>
          <input
            id="at-to"
            type="date"
            max={todayStr()}
            value={toDate}
            onChange={(e) => e.target.value && setToDate(e.target.value)}
            className="bg-transparent border-none text-sm text-gray-800 font-medium focus:outline-none focus:ring-0"
          />
        </div>

        {/* Employee */}
        <div className="relative">
          <div className="flex items-center gap-2 h-[41px] rounded-lg border border-gray-200 bg-white pl-4 pr-3 shadow-sm">
            <label htmlFor="at-emp" className="text-sm text-gray-800 font-medium whitespace-nowrap">Employee</label>
            <span className="text-gray-200">|</span>
            <input
              id="at-emp"
              type="text"
              value={empText}
              placeholder="All employees"
              autoComplete="off"
              onChange={(e) => {
                setEmpText(e.target.value);
                setEmpId(""); // invalid until a staff row is picked
                setSuggestOpen(true);
              }}
              onFocus={() => setSuggestOpen(true)}
              onBlur={() => setSuggestOpen(false)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              className="w-[220px] bg-transparent border-none text-sm text-gray-800 font-medium focus:outline-none focus:ring-0"
            />
            {empText && (
              <button
                type="button"
                onClick={clearEmployee}
                className="text-xs font-medium text-gray-500 hover:text-gray-800"
                aria-label="Clear employee"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setStaffSearch(empText);
                setStaffOpen(true);
              }}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-900"
            >
              Browse
            </button>
          </div>

          {suggestOpen && empText.trim() !== "" && (
            <ul className="absolute z-20 mt-1 w-full min-w-[260px] max-h-60 overflow-y-auto rounded-md border border-gray-200 bg-white shadow-lg">
              {suggestions.length === 0 ? (
                <li className="px-3 py-2 text-sm text-gray-500">No matching employee</li>
              ) : (
                suggestions.map((s) => (
                  <li
                    key={s.Staff_Id}
                    // mouseDown fires before the input's blur, so the click is not lost
                    onMouseDown={(e) => {
                      e.preventDefault();
                      selectEmployee(s);
                    }}
                    className="cursor-pointer px-3 py-2 text-sm hover:bg-indigo-50"
                  >
                    <span className="font-medium text-gray-900">
                      {s.Staff_Name}({s.Staff_Id})
                    </span>
                    {s.DESIG_NAME && <span className="ml-2 text-xs text-gray-500">{s.DESIG_NAME}</span>}
                  </li>
                ))
              )}
            </ul>
          )}
        </div>

        <button
          type="button"
          onClick={handleSearch}
          disabled={loading}
          className="bg-blue-600 hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed text-white font-medium h-[41px] px-5 rounded-lg shadow transition"
        >
          {loading ? "Loading..." : "View"}
        </button>
      </div>

      {/* Summary */}
      {searched && !loading && (
        <div className="mb-3 flex flex-wrap items-center gap-x-6 gap-y-1 text-sm text-gray-700">
          <span>Rows: <b>{rows.length}</b></span>
          <span>Employees: <b>{employeeCount}</b></span>
          <span>Total hours: <b>{totalHours.toFixed(2)} h</b></span>
        </div>
      )}

      {/* Table */}
      <div className="bg-white shadow-md rounded-lg overflow-hidden border border-gray-200">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                {HEADERS.map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-sm font-semibold text-gray-800 tracking-wider whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {loading ? (
                <tr>
                  <td colSpan={HEADERS.length} className="px-6 py-4 text-center text-gray-500">Loading...</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={HEADERS.length} className="px-6 py-4 text-center text-gray-500">
                    No timesheet entries found for the selected dates{empId ? " and employee" : ""}.
                  </td>
                </tr>
              ) : (
                rows.map((r, i) => (
                  <tr key={`${r.emp_id}-${r.activity_id}`} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm text-gray-900">{i + 1}</td>
                    <td className="px-4 py-3 text-sm text-gray-900 whitespace-nowrap">{fmt(r.activity_date)}</td>
                    <td className="px-4 py-3 text-sm text-gray-900 whitespace-nowrap font-medium">{empLabel(r.emp_id)}</td>
                    <td className="px-4 py-3 text-sm text-gray-900">{r.project_name}</td>
                    <td className="px-4 py-3 text-sm text-gray-900">{r.module_name}</td>
                    <td className="px-4 py-3 text-sm text-gray-900">{r.activity_type_name}</td>
                    <td className="px-4 py-3 text-sm text-gray-900">{r.start_time}</td>
                    <td className="px-4 py-3 text-sm text-gray-900">{r.end_time}</td>
                    <td className="px-4 py-3 text-sm text-gray-900 tabular-nums">{Number(r.total_hours).toFixed(2)}</td>
                    <td className="px-4 py-3 text-sm text-gray-900 min-w-[220px] max-w-[320px] break-words">{r.activity_description}</td>
                    <td className="px-4 py-3 text-sm text-gray-900">{r.source}</td>
                    <td className="px-4 py-3 text-sm">
                      <span className={statusBadge(r.verify_status)}>{r.verify_status || "-"}</span>
                      {r.verified_by && (
                        <div className="mt-0.5 text-xs text-gray-500 whitespace-nowrap">
                          {empLabel(r.verified_by)}{r.verified_date ? ` · ${fmt(r.verified_date)}` : ""}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-900 min-w-[140px] max-w-[260px] break-words">
                      {r.manager_remarks || "-"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Staff lookup for the Employee filter */}
      <Stafffetch
        open={staffOpen}
        onClose={() => setStaffOpen(false)}
        inst_id={selectedinstId}
        div_id={DEFAULT_DIV_ID}
        initialSearch={staffSearch}
        onSelectStaff={selectEmployee}
      />
    </div>
  );
};

export default ApproverTimesheet;
