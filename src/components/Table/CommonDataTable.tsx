import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

export interface ColumnDef<T> {
  label: string;
  key: string;
  sortable: boolean;
  visibleOnMobile?: boolean;
  priority?: number; // lower number = higher priority = shown first / hidden last
  align?: "left" | "center" | "right";
  render?: (row: T, index: number) => React.ReactNode;
  headerRender?: () => React.ReactNode;
}

interface SortConfig {
  key: string | null;
  direction: "asc" | "desc";
}

interface DataTableProps<T> {
  columns: ColumnDef<T>[];
  data: T[];
  sortConfig: SortConfig;
  onSort: (key: string) => void;
  expandedRows?: Set<number>;
  onToggleRow?: (index: number) => void;
  startIndex: number;
  expandedContent?: (row: T, index: number) => React.ReactNode;
  onRowClick?: (row: T) => void;
  /**
   * OPT-IN. When true the table measures its own container and hides the
   * lowest-priority columns until it fits, so it never needs a horizontal
   * scrollbar. When false/omitted the table behaves exactly as before.
   */
  autoFit?: boolean;
}

type ScreenType = "desktop" | "desktop-small" | "tablet" | "mobile";

// Checks where cells and their content actually end, instead of trusting the table width
const isOverflowing = (box: HTMLElement, table: HTMLTableElement) => {
  const limit = box.getBoundingClientRect().right + 0.5;

  if (table.scrollWidth > box.clientWidth + 1) return true;
  if (table.getBoundingClientRect().right > limit + 1) return true;

  // header + first rows are enough to know if the columns fit
  const rows = Array.from(table.rows).slice(0, 3);
  for (const row of rows) {
    for (const cell of Array.from(row.cells)) {
      if (cell.scrollWidth > cell.clientWidth + 1) return true;
      if (cell.getBoundingClientRect().right > limit + 1) return true;
      for (const el of Array.from(cell.querySelectorAll("*"))) {
        if (el.getBoundingClientRect().right > limit + 1) return true; // buttons, icons...
      }
    }
  }
  return false;
};

// autoFit mode: always keep at least this many columns in the main row
const MIN_VISIBLE_COLUMNS = 3;

function CommonDataTable<T extends Record<string, any>>({
  columns,
  data,
  sortConfig,
  onSort,
  expandedRows,
  onToggleRow,
  startIndex,
  expandedContent,
  onRowClick,
  autoFit = false,
}: DataTableProps<T>) {
  // ================= LEGACY: window-width based columns =================
  const [screen, setScreen] = useState<ScreenType>("desktop");

  useEffect(() => {
    if (autoFit) return;
    const update = () => {
      const w = window.innerWidth;
      if (w < 768) setScreen("mobile");
      else if (w < 1024) setScreen("tablet");
      else if (w < 1280) setScreen("desktop-small");
      else setScreen("desktop");
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [autoFit]);

  // ================= AUTO-FIT: container based columns =================
  const boxRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  const [visibleCount, setVisibleCount] = useState<number>(columns.length);
  const [, setMeasureTick] = useState(0);
  const minCount = Math.min(MIN_VISIBLE_COLUMNS, columns.length);

  const byPriority = useMemo(() => {
    const eff = (c: ColumnDef<T>) =>
      c.key === "action" ? 3.5 : (c.priority ?? 999); 
    return [...columns].sort((a, b) => eff(a) - eff(b));
  }, [columns]);

  // container resized → start again from the widest layout
  useEffect(() => {
    if (!autoFit) return;
    const el = boxRef.current;
    if (!el) return;

    let lastWidth = el.clientWidth;
    const observer = new ResizeObserver(() => {
      const w = el.clientWidth;
      if (w !== lastWidth) {
        lastWidth = w;
        setVisibleCount(columns.length);
        setMeasureTick((t) => t + 1);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [autoFit, columns.length]);

  // data / column count changed → re-measure
  useLayoutEffect(() => {
    if (!autoFit) return;
    setVisibleCount(columns.length);
  }, [autoFit, columns.length, data.length]);

  // overflowing → hide the lowest-priority column
  useLayoutEffect(() => {
    if (!autoFit) return;
    const box = boxRef.current;
    const table = tableRef.current;
    if (!box || !table) return;
    if (box.clientWidth <= 0) return; // not laid out yet

    if (visibleCount > minCount && isOverflowing(box, table)) {
      setVisibleCount((c) => c - 1);
    }
  });

  // ================= VISIBLE / HIDDEN COLUMNS =================
  const visibleColumns = useMemo(() => {
    if (autoFit) {
      const keys = new Set(byPriority.slice(0, visibleCount).map((c) => c.key));
      return columns.filter((c) => keys.has(c.key)); // keep original order
    }
    return columns.filter((col) => {
      if (screen === "desktop") return true;
      if (screen === "desktop-small") return (col.priority ?? 999) <= 7;
      if (screen === "tablet") return (col.priority ?? 999) <= 5;
      return (col.priority ?? 999) <= 3; // mobile
    });
  }, [autoFit, columns, byPriority, visibleCount, screen]);

  const hiddenColumns = useMemo(
    () =>
      columns.filter((col) => !visibleColumns.some((vc) => vc.key === col.key)),
    [columns, visibleColumns],
  );

  const hasHiddenColumns = hiddenColumns.length > 0;
  const showExpandToggle = Boolean(onToggleRow) && hasHiddenColumns;

  // autoFit only: shrink checkbox / S.No columns to their content
  const narrowStyle = (col: ColumnDef<T>): React.CSSProperties | undefined =>
    autoFit && (col.key === "select" || col.key === "serial")
      ? { width: "1%", whiteSpace: "nowrap", paddingLeft: 6, paddingRight: 6 }
      : undefined;

  const tableEl = (
    <table ref={tableRef} className="datatable-latest" style={autoFit ? { width: "100%", tableLayout: "auto" } : undefined}>
        <thead>
          <tr className="table-header-style-latest">
            {showExpandToggle && <th style={{ width: "40px" }}></th>}

            {visibleColumns.map((col) => (
              <th
                key={col.key}
                className="text-center"
                onClick={() =>
                  col.key !== "serial" && col.sortable && onSort(col.key)
                }
              style={{ cursor: col.sortable ? "pointer" : "default", ...narrowStyle(col) }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "6px",
                  }}
                >
                  <span
                    style={{
                      flex: 1,
                      textAlign: "center",
                      whiteSpace: "nowrap",
                    }}
                  >
                 {col.headerRender ? col.headerRender() : col.label}
                  </span>
                  <span style={{ flexShrink: 0 }}>
                    {col.sortable && (
                      <span>
                        {sortConfig.key === col.key ? (
                          sortConfig.direction === "asc" ? (
                            <ArrowUp size={16} />
                          ) : (
                            <ArrowDown size={16} />
                          )
                        ) : (
                          <ArrowUpDown size={16} />
                        )}
                      </span>
                    )}
                  </span>
                </div>
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {data.length > 0 ? (
            data.map((row, i) => {
            const toggled = expandedRows?.has(i) ?? false;
            const isExpanded = autoFit && data.length === 1 ? !toggled : toggled;

              return (
                <React.Fragment key={i}>
                  <tr
                    onClick={() => onRowClick?.(row)}
                    style={{ cursor: onRowClick ? "pointer" : "default" }}
                  >
                    {showExpandToggle && (
                      <td className="text-center">
                        <button
                          className="btn btn-sm"
                          style={{ backgroundColor: "#e5e9ed" }}
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleRow?.(i);
                          }}
                        >
                          {isExpanded ? (
                            <ChevronDown size={16} color="#000" />
                          ) : (
                            <ChevronUp size={16} color="#000" />
                          )}
                        </button>
                      </td>
                    )}

                    {visibleColumns.map((col) => (
                      <td
                        key={col.key}
                        style={{
                          textAlign:
                            col.align ||
                          (col.visibleOnMobile ? "left" : "center"),...narrowStyle(col),
                        }}
                      >
                        {col.key === "serial"
                          ? startIndex + i + 1
                          : col.render
                            ? col.render(row, i)
                            : row[col.key]}
                      </td>
                    ))}
                  </tr>

                  {isExpanded && hasHiddenColumns && (
                    <tr>
                      <td
                        colSpan={
                          visibleColumns.length + (showExpandToggle ? 1 : 0)
                        }
                      >
                        <div className="p-2 bg-light rounded">
                          <div className="d-flex flex-column gap-2 text-start">
                            {hiddenColumns.map((col) => (
                              <div
                                key={col.key}
                                style={{
                                  display: "flex",
                                  justifyContent: "flex-start",
                                  alignItems: "center",
                                  gap: 8,
                                  textAlign: "left",
                                ...(autoFit ? { flexWrap: "wrap" } : {}),
                                }}
                              >
                              <b style={{ minWidth: autoFit ? 120 : 140 }}>
                                {col.label}
                              </b>
                              :
                                <span>
                                  {col.key === "serial"
                                    ? startIndex + i + 1
                                    : col.render
                                      ? col.render(row, i)
                                      : (row[col.key] ?? "-")}
                                </span>
                              </div>
                            ))}
                            {expandedContent && expandedContent(row, i)}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })
          ) : (
            <tr>
              <td
                colSpan={visibleColumns.length + (showExpandToggle ? 1 : 0)}
                className="no-data"
              >
                No data available in table
              </td>
            </tr>
          )}
        </tbody>
      </table>
  );

  return (
    <div className="table-responsive px-3 pb-3">
      {autoFit ? (
        // measured box: never scrolls, columns are removed instead
        <div ref={boxRef} style={{ width: "100%", overflow: "hidden", padding: "0 1px", boxSizing: "border-box" }}>
          {tableEl}
        </div>
      ) : (
        tableEl
      )}
    </div>
  );
}

export default CommonDataTable;