import React, { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";

import {
  fetchActTaskEntries,
  type ActTaskEntry,
} from "../../api/AssignedTaskEntryApiServices";
import {
  Modal,
  Progress,
  SummaryStat,
  cls,
  fmt,
  hhmm,
  statusClass,
  statusLabel,
} from "./taskUi";

export interface HistoryEmployee {
  EMP_ID: string;
  TASK_STATUS: string;
  COMPLETION_PERCENT?: number;
}

interface Props {
  instId: number;
  divId: number;
  projectId: number;
  moduleId: number;
  taskId: number;
  taskTitle: string;
  projectName: string;
  moduleName: string;
  employees: HistoryEmployee[];
  initialEmpId?: string;
  empLabel: (id: string) => string;
  onClose: () => void;
}

const ENTRY_HEADERS = [
  "S.No", "Date", "Task Type", "From", "To", "Hours", "Work Done", "Remarks",
];

const WorkHistoryModal: React.FC<Props> = ({
  instId,
  divId,
  projectId,
  moduleId,
  taskId,
  taskTitle,
  projectName,
  moduleName,
  employees,
  initialEmpId,
  empLabel,
  onClose,
}) => {
  const [empId, setEmpId] = useState("");
  const [entries, setEntries] = useState<ActTaskEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const requestId = useRef(0);

  const load = async (id: string) => {
    const req = ++requestId.current;
    setEmpId(id);
    setEntries([]);
    if (!id) return;

    setLoading(true);
    try {
      const list = await fetchActTaskEntries(instId, divId, id, projectId, moduleId, taskId);
      if (req === requestId.current) setEntries(list);
    } catch (error) {
      console.error("Failed to load work history", error);
      if (req === requestId.current) {
        setEntries([]);
        toast.error("Could not load work history.");
      }
    } finally {
      if (req === requestId.current) setLoading(false);
    }
  };

  useEffect(() => {
    load(initialEmpId || employees[0]?.EMP_ID || "");
    return () => {
      requestId.current++;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const emp = employees.find((e) => e.EMP_ID === empId);
  const hours = useMemo(
    () => entries.reduce((s, e) => s + (Number(e.total_hours) || 0), 0),
    [entries],
  );

  return (
    <Modal size="lg" title="Work History" onClose={onClose}>
      <div className="mb-4 rounded-xl border border-[#e3e6ea] bg-[#f5f7f9] p-3 sm:p-4">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-start sm:justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1 text-sm text-slate-800">
            <div className="flex flex-wrap gap-x-6 gap-y-1">
              <div>
                <span className="text-gray-500">Domain : </span>
                <b>{projectName}</b>
              </div>
              <div>
                <span className="text-gray-500">Job : </span>
                <b>{moduleName}</b>
              </div>
            </div>
            <div className="break-words">
              <span className="text-gray-500">Task : </span>
              <b>{taskTitle}</b>
              {/* <span className="ml-2 text-xs text-gray-500">(Task {taskId})</span> */}
            </div>
          </div>

          <div className="w-full sm:w-auto">
            <label htmlFor="hist-emp" className="sr-only">Employee</label>
            <select
              id="hist-emp"
              value={empId}
              onChange={(e) => load(e.target.value)}
              className={`${cls.filterSelect} w-full sm:w-auto`}
            >
              {employees.map((e) => (
                <option key={e.EMP_ID} value={e.EMP_ID}>
                  {empLabel(e.EMP_ID)} · {statusLabel(e.TASK_STATUS)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <SummaryStat label="Total Hours">
            {loading ? "–" : `${hours.toFixed(2)} h`}
          </SummaryStat>
          <SummaryStat label="Entries">
            {loading ? "–" : entries.length}
          </SummaryStat>
          {emp?.COMPLETION_PERCENT !== undefined && (
            <SummaryStat label="Progress">
              <Progress value={emp.COMPLETION_PERCENT} />
            </SummaryStat>
          )}
          <SummaryStat label="Status">
            <span className={statusClass(emp?.TASK_STATUS)}>
              {statusLabel(emp?.TASK_STATUS) || "–"}
            </span>
          </SummaryStat>
        </div>
      </div>

      {loading ? (
        <div className="py-10 text-center text-sm text-gray-500" role="status">
          Loading work history…
        </div>
      ) : entries.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-1 px-4 py-10 text-center">
          <div className="text-sm font-semibold text-slate-700">
            No work entries found for this employee
          </div>
          <div className="text-xs text-gray-500">
            Entries show up here once the employee logs work on this task.
          </div>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden sm:block overflow-x-auto rounded-lg border border-[#e3e6ea]">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr>
                  {ENTRY_HEADERS.map((h) => (
                    <th key={h} className={cls.th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {entries.map((en, i) => (
                  <tr key={en.entry_id} className="hover:bg-[#fafbfc]">
                    <td className={cls.td}>{i + 1}</td>
                    <td className={`${cls.td} whitespace-nowrap`}>{fmt(en.activity_date)}</td>
                    <td className={cls.td}>{en.task_type_name}</td>
                    <td className={cls.td}>{hhmm(en.start_time)}</td>
                    <td className={cls.td}>{hhmm(en.end_time)}</td>
                    <td className={`${cls.td} tabular-nums`}>{Number(en.total_hours).toFixed(2)}</td>
                    <td className={`${cls.td} min-w-[140px] max-w-[260px] break-words`}>
                      {en.entry_task_description}
                    </td>
                    <td className={`${cls.td} min-w-[100px] max-w-[200px] break-words`}>
                      {en.remarks || "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[#f5f7f9]">
                  <td colSpan={5} className="px-2.5 py-2 text-right text-sm font-semibold text-slate-700">
                    Total Hours
                  </td>
                  <td className="px-2.5 py-2 text-center text-sm font-bold tabular-nums text-slate-800">
                    {hours.toFixed(2)}
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Mobile cards */}
          <ul className="sm:hidden flex flex-col gap-2">
            {entries.map((en) => (
              <li key={en.entry_id} className="rounded-xl border border-[#e3e6ea] p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-semibold text-slate-700">
                    {fmt(en.activity_date)}
                  </div>
                  <div className="text-xs font-semibold tabular-nums text-slate-700">
                    {Number(en.total_hours).toFixed(2)} h
                  </div>
                </div>
                <div className="mt-1 text-xs text-gray-500">
                  {en.task_type_name} · {hhmm(en.start_time)} – {hhmm(en.end_time)}
                </div>
                <p className="mt-2 text-sm text-gray-800 break-words">
                  {en.entry_task_description}
                </p>
                {en.remarks && (
                  <p className="mt-1 text-xs text-gray-500 break-words">
                    <span className="font-semibold">Remarks:</span> {en.remarks}
                  </p>
                )}
              </li>
            ))}
            <li className="rounded-xl bg-[#f5f7f9] px-3 py-2 flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-700">Total Hours</span>
              <span className="text-sm font-bold tabular-nums text-slate-800">
                {hours.toFixed(2)}
              </span>
            </li>
          </ul>
        </>
      )}

      <div className={`${cls.modalActions} mt-4 border-t border-[#e3e6ea] pt-3`}>
        <button className={cls.btnClose} onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  );
};

export default WorkHistoryModal;