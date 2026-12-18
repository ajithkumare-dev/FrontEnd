import React, { useEffect, useMemo, useState } from "react";
import {
  fetchStaffDetails,
  type StaffDetailsRow,
} from "../../api/TransactionApiService";
import { exportCopy, exportExcel, exportCSV, exportPDF } from "../../utils/exportUtils";
import { ArrowUp, ArrowDown, ArrowUpDown } from "lucide-react";


type Props = {
  open: Boolean;
  onClose: () => void;
  inst_id: number;
  div_id: number;
  initialSearch?: string; // NEW: text typed in the calling field
  onSelectStaff?: (staff: StaffDetailsRow) => void;
};

const Stafffetch: React.FC<Props> = ({
  open,
  onClose,
  inst_id,
  div_id,
  initialSearch = "", // NEW
  onSelectStaff,
}) => {
  const [staffList, setStaffList] = useState<StaffDetailsRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sortConfig, setSortConfig] = useState<{
  key: string;
  direction: "asc" | "desc" | "";
}>({
  key: "",
  direction: ""
});

  // pagination
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // pagination logic (short format)
  const getPaginationPages = (current: number, total: number) => {
    const pages: (number | string)[] = [];

    if (total <= 7) {
      for (let i = 1; i <= total; i++) pages.push(i);
      return pages;
    }

    // Always show first page
    pages.push(1);

    // If current is far from start, show dots
    if (current > 3) pages.push("...");

    // middle pages (current-1, current, current+1)
    const middlePages = [current - 1, current, current + 1]
      .filter((p) => p > 1 && p < total);

    pages.push(...middlePages);

    // If current is far from end, show dots
    if (current < total - 2) pages.push("...");

    // Always show last page
    pages.push(total);

    return pages;
  };

  // NEW: seed the search box with the typed text every time the modal opens
  useEffect(() => {
    if (open) {
      setSearch(initialSearch);
      setPage(1);
    }
  }, [open, initialSearch]);

  useEffect(() => {
    if (!open) return;

    const loadStaff = async () => {
      setLoading(true);
      setError("");

      try {
        const data = await fetchStaffDetails({
          INST_ID: inst_id,
          DIV_ID: div_id,
        });
         console.log("inst:", inst_id);

        setStaffList(data);
         console.log("Fetched Staff Details:", data);
        setPage(1);
      } catch (err) {
        console.error(err);
        setError("Failed to load staff details");
      } finally {
        setLoading(false);
      }
    };

    loadStaff();
  }, [open, inst_id, div_id]);

  const handleSort = (key: string) => {
  setSortConfig((prev) => {
    if (prev.key === key) {
      if (prev.direction === "asc") return { key, direction: "desc" };
      if (prev.direction === "desc") return { key: "", direction: "" };
    }
    return { key, direction: "asc" };
  });
};

  const filteredStaff = useMemo(() => {
    if (!search.trim()) return staffList;

    const term = search.toLowerCase();

    return staffList.filter((s) => {
      return (
        s.Staff_Id?.toLowerCase().includes(term) ||
        s.Staff_Name?.toLowerCase().includes(term) ||
        s.DESIG_NAME?.toLowerCase().includes(term) ||
        s.STATUS?.toLowerCase().includes(term)
      );
    });
  }, [search, staffList]);



  const sortedStaff = useMemo(() => {
  if (!sortConfig.key || !sortConfig.direction) return filteredStaff;

  return [...filteredStaff].sort((a, b) => {
    const valA = String(a[sortConfig.key as keyof StaffDetailsRow] ?? "").toLowerCase();
    const valB = String(b[sortConfig.key as keyof StaffDetailsRow] ?? "").toLowerCase();

    if (valA < valB) return sortConfig.direction === "asc" ? -1 : 1;
    if (valA > valB) return sortConfig.direction === "asc" ? 1 : -1;
    return 0;
  });
}, [filteredStaff, sortConfig]);

 const totalPages = Math.ceil(sortedStaff.length / pageSize);

  const paginatedStaff = useMemo(() => {
    const start = (page - 1) * pageSize;
    return sortedStaff.slice(start, start + pageSize);
  }, [sortedStaff, page]);

  const handleSelect = (staff: StaffDetailsRow) => {
    if (onSelectStaff) {
      onSelectStaff(staff);
    }
    onClose();
  };

  const exportData = useMemo(() => {
    return sortedStaff.map((s, index) => ({
      "S.No": index + 1,
      "Employee ID": s.Staff_Id,
      "Employee Name": s.Staff_Name,
      "Designation": s.DESIG_NAME,
      "Status": s.STATUS,
    }));
  }, [sortedStaff]);
  if (!open) return null;

  return (
    // z-index above the assignment modal (which uses z-50)
    <div
      className="overlay"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 60,
        background: "rgba(0,0,0,0.4)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
        <div
          className="staff-table-modal"
          style={{
            background: "#fff",
            width: "90%",
            maxWidth: "900px",
            maxHeight: "90vh",
            overflowY: "auto",
            borderRadius: "8px",
            padding: "16px",
            boxShadow: "0 10px 30px rgba(0,0,0,0.25)",
          }}
        >
                {/* Header */}
                <div className="modal-header-overlay">
                  <h6>Employee Details</h6>
                  <button className="close-btn"
                  type="button"
                  onClick={() => {
            setSearch("");   // clear
            setPage(1);
            onClose();
          }}
          >
            &times;
          </button>
        </div>

        {/* Content */}
        <div className="modal-content">
          {/* Search */}
          <div style={{ marginBottom: "12px", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
            <select
              className="export-select"
              style={{ maxWidth: "80px" }}
              value=""
              onChange={async (e) => {
                const value = e.target.value;
                if (!value) return;

                const fileName = `StaffDetails_${inst_id}_${div_id}`;

                if (value === "copy") await exportCopy(exportData);
                if (value === "excel") exportExcel(exportData, `${fileName}.xlsx`);
                if (value === "csv") exportCSV(exportData, `${fileName}.csv`);
                if (value === "pdf") exportPDF(exportData, `${fileName}.pdf`);

                e.target.value = "";
              }}
            >
              <option value="">Export</option>
              <option value="copy">Copy</option>
              <option value="excel">Excel</option>
              <option value="csv">CSV</option>
              <option value="pdf">PDF</option>
            </select>
            <input
              type="text"
              autoFocus
              onFocus={(e) => {
                // keep the caret at the end so the user can keep typing
                const len = e.target.value.length;
                e.target.setSelectionRange(len, len);
              }}
              placeholder="Search by Employee ID / Name / Designation..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              style={{
                width: "100%",
                maxWidth: "400px",
                padding: "10px",
                borderRadius: "6px",
                border: "1px solid #ccc",
                alignSelf: "end",
                height: "30px",
                fontSize: "12px"
              }}
            />
          </div>

          {/* Loading / Error */}
          {loading && <p>Loading Employee details...</p>}
          {error && <p style={{ color: "red" }}>{error}</p>}


          {/* Table */}
          {!loading && !error && (
            <>
              <table className="table-modern">
                <thead>
                  <tr>
                    <th>S.No</th>
                   {[
                      { label: "Employee ID", key: "Staff_Id" },
                      { label: "Employee Name", key: "Staff_Name" },
                      {label:"Designation", key: "DESIG_NAME"},
                      { label: "Status", key: "STATUS" }
                    ].map((col) => (
                      <th key={col.key}>
                        <div style={{ display: "flex", justifyContent: "center", alignItems: "center" }}>

                          <span>{col.label}</span>

                          <span style={{ marginLeft: 6, cursor: "pointer" }}>
                            {sortConfig.key === col.key ? (
                              sortConfig.direction === "asc" ? (
                                <ArrowUp size={16} onClick={() => handleSort(col.key)} />
                              ) : (
                                <ArrowDown size={16} onClick={() => handleSort(col.key)} />
                              )
                            ) : (
                              <ArrowUpDown size={16} onClick={() => handleSort(col.key)} />
                            )}
                          </span>

                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {paginatedStaff.length > 0 ? (
                   paginatedStaff.map((staff, index) => (
                      <tr
                        key={staff.RowNumber}
                        style={{ cursor: "pointer" }}
                        onClick={() => handleSelect(staff)}
                      >
                        {/* correct serial number */}
                        <td>{(page - 1) * pageSize + index + 1}</td>

                        <td>{staff.Staff_Id}</td>

                        {/* correct name */}
                        <td style={{ textAlign: "left" }}>{staff.Staff_Name}</td>
                        <td style={{ textAlign: "left" }}>{staff.DESIG_NAME}</td>
                        <td>{staff.STATUS}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} style={{ textAlign: "center" }}>
                        No staff found
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>

              {/* Pagination (Short Style) */}
              {totalPages > 1 && (
                <div
                  style={{
                    display: "flex",
                    justifyContent: "center",
                    marginTop: "15px",
                    gap: "8px",
                    flexWrap: "wrap",
                    alignItems: "center",
                  }}
                >
                  <button
                    type="button"
                    disabled={page === 1}
                    onClick={() => setPage((prev) => prev - 1)}
                    style={{
                      padding: "6px 12px",
                      borderRadius: "6px",
                      border: "1px solid #ccc",
                      cursor: page === 1 ? "not-allowed" : "pointer",
                    }}
                  >
                    Prev
                  </button>

                  {getPaginationPages(page, totalPages).map((p, index) =>
                    p === "..." ? (
                      <span key={`dots-${index}`} style={{ padding: "6px 10px" }}>
                        ...
                      </span>
                    ) : (
                      <button
                        type="button"
                        key={`page-${p}-${index}`}
                        onClick={() => setPage(p as number)}
                        style={{
                          padding: "6px 12px",
                          borderRadius: "6px",
                          border: "1px solid #ccc",
                          background: page === p ? "#007bff" : "white",
                          color: page === p ? "white" : "black",
                          cursor: "pointer",
                        }}
                      >
                        {p}
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    disabled={page === totalPages}
                    onClick={() => setPage((prev) => prev + 1)}
                    style={{
                      padding: "6px 12px",
                      borderRadius: "6px",
                      border: "1px solid #ccc",
                      cursor: page === totalPages ? "not-allowed" : "pointer",
                    }}
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default Stafffetch;
