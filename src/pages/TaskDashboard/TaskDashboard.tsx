import React, { useEffect, useMemo, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download, RotateCcw } from "lucide-react";
import { useLocation } from "react-router-dom";
import { toast } from "react-toastify";
import { fetchInstitutionList, type InstitutionData } from "../../api/loginApiServices";
import { listTaskStatusBoard, type TaskStatusBoardRow } from "../../api/TaskAssignApiServices";
import { fetchStaffDetails, type StaffDetailsRow } from "../../api/TransactionApiService";
import { exportCSV } from "../../utils/exportUtils";

const DIV_ID = 1;

const STATUS = [
  { id: "P", name: "Pending", color: "#f2b705" },
  { id: "I", name: "In Progress", color: "#2f80ed" },
  { id: "C", name: "Completed", color: "#27ae60" },
];
const statusName = (id: string) => STATUS.find((s) => s.id === id)?.name ?? id;

type Key = "project" | "module" | "emp" | "alloc" | "status";
type Picks = Partial<Record<Key, string>>;

const allocOf = (r: TaskStatusBoardRow) =>
  (r.TASK_ASSIGNED_BY ?? "").trim().toLowerCase() === (r.EMP_ID ?? "").trim().toLowerCase() ? "Self" : "Approver";

const valueOf: Record<Key, (r: TaskStatusBoardRow) => string> = {
  project: (r) => String(r.PROJECT_ID),
  module: (r) => `${r.PROJECT_ID}-${r.MODULE_ID}`,
  emp: (r) => r.EMP_ID,
  alloc: allocOf,
  status: (r) => r.WORK_STATUS,
};

const fmt = (s: string) => s.slice(0, 10).split("-").reverse().join("-");
const sum = (list: TaskStatusBoardRow[], f: (r: TaskStatusBoardRow) => number) =>
  list.reduce((s, r) => s + (Number(f(r)) || 0), 0);

// one bar per group, split by status
const groupBy = (list: TaskStatusBoardRow[], key: Key, label: (r: TaskStatusBoardRow) => string) => {
  const map = new Map<string, any>();
  list.forEach((r) => {
    const id = valueOf[key](r);
    const g = map.get(id) ?? { id, name: label(r), P: 0, I: 0, C: 0, total: 0, hours: 0 };
    g[r.WORK_STATUS] += 1;
    g.total += 1;
    g.hours = +(g.hours + (Number(r.HOURS_LOGGED) || 0)).toFixed(2);
    map.set(id, g);
  });
  return [...map.values()].sort((a, b) => b.total - a.total);
};

const control =
  "h-[34px] rounded-md border border-gray-300 bg-white px-2.5 text-sm text-slate-700 focus:outline-none focus:border-[#24a7f8]";

const Card: React.FC<{ title: string; wide?: boolean; height?: number; children: React.ReactElement }> = ({
  title, wide, height = 260, children,
}) => (
  <section className={`rounded-xl border border-[#e3e6ea] bg-white p-3 shadow-sm ${wide ? "lg:col-span-2" : ""}`}>
    <h2 className="mb-2 text-sm font-semibold text-slate-700">{title}</h2>
    <div className="max-h-[340px] overflow-y-auto">
      <ResponsiveContainer width="100%" height={height}>{children}</ResponsiveContainer>
    </div>
  </section>
);

const TaskDashboard: React.FC = () => {
  const [insts, setInsts] = useState<InstitutionData[]>([]);
  const [instId, setInstId] = useState(() => Number(sessionStorage.getItem("inst_id")) || 1);
  const [rows, setRows] = useState<TaskStatusBoardRow[]>([]);
  const [staff, setStaff] = useState<StaffDetailsRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [picks, setPicks] = useState<Picks>({});

const location = useLocation();
const path = location.pathname.replace("/", "");

  useEffect(() => {
    fetchInstitutionList(path, 0)
      .then((res) => res.status === 200 && setInsts(res.data))
      .catch(() => setInsts([]));
  }, []);

  useEffect(() => {
    let ignore = false;
    setRows([]);
    setPicks({});
    if (!instId) return;
    setLoading(true);
    listTaskStatusBoard({ INST_ID: instId, DIV_ID })
      .then((data) => !ignore && setRows(data))
      .catch((e) => !ignore && toast.error(e.message || "Could not load the dashboard."))
      .finally(() => !ignore && setLoading(false));
    fetchStaffDetails({ INST_ID: instId, DIV_ID }).then((data) => !ignore && setStaff(data));
    return () => { ignore = true; };
  }, [instId]);

  const staffName = (id: string) => staff.find((s) => s.Staff_Id === id)?.Staff_Name ?? id;

  const toggle = (key: Key, value?: string) =>
    setPicks((p) => ({ ...p, [key]: !value || p[key] === value ? undefined : value }));
  const click = (key: Key) => (d: any) => toggle(key, d?.payload?.id ?? d?.id);

  const dated = useMemo(
    () => rows.filter((r) => {
      const d = (r.ASSIGNED_DATE || "").slice(0, 10);
      return (!from || d >= from) && (!to || d <= to);
    }),
    [rows, from, to],
  );

  // a chart ignores its own selection, so the other values stay clickable
  const apply = (except?: Key) =>
    dated.filter((r) =>
      (Object.keys(picks) as Key[]).every((k) => k === except || !picks[k] || valueOf[k](r) === picks[k]),
    );

  const data = apply();
  const done = data.filter((r) => r.WORK_STATUS === "C").length;

  const kpis = [
    { label: "Assignments", value: data.length },
    { label: "Unique tasks", value: new Set(data.map((r) => `${r.PROJECT_ID}-${r.MODULE_ID}-${r.TASK_ID}`)).size },
    { label: "Employees", value: new Set(data.map((r) => r.EMP_ID)).size },
    { label: "Pending", value: data.filter((r) => r.WORK_STATUS === "P").length },
    { label: "In progress", value: data.filter((r) => r.WORK_STATUS === "I").length },
    { label: "Completion", value: `${data.length ? Math.round((done / data.length) * 100) : 0}%` },
    { label: "Hours logged", value: sum(data, (r) => r.HOURS_LOGGED).toFixed(2) },
  ];

  const statusData = STATUS.map((s) => ({ ...s, value: apply("status").filter((r) => r.WORK_STATUS === s.id).length }));
  const allocData = [
    { id: "Approver", name: "Approver assigned", color: "#6c5ce7" },
    { id: "Self", name: "Self assigned", color: "#00b8a9" },
  ].map((a) => ({ ...a, value: apply("alloc").filter((r) => allocOf(r) === a.id).length }));

  const verifyData = [
    { name: "Verified", color: "#27ae60", value: sum(data, (r) => r.VERIFIED_COUNT) },
    { name: "Pending", color: "#f2b705", value: sum(data, (r) => r.PENDING_COUNT) },
    { name: "Rejected", color: "#e5484d", value: sum(data, (r) => r.REJECTED_COUNT) },
    { name: "Not submitted", color: "#9aa4b2", value: sum(data, (r) => r.NOT_SUBMITTED_COUNT) },
  ];

  const domains = groupBy(apply("project"), "project", (r) => r.PROJECT_SNAME || r.PROJECT_NAME);
  const jobs = groupBy(apply("module"), "module", (r) => `${r.MODULE_SNAME || r.MODULE_NAME} (${r.PROJECT_SNAME})`);
  const employees = groupBy(apply("emp"), "emp", (r) => staffName(r.EMP_ID));

  const trend = Object.entries(
    data.reduce<Record<string, number>>((m, r) => {
      const d = (r.ASSIGNED_DATE || "").slice(0, 10);
      m[d] = (m[d] ?? 0) + 1;
      return m;
    }, {}),
  ).sort(([a], [b]) => a.localeCompare(b)).map(([d, count]) => ({ date: fmt(d), count }));

  const open = data.filter((r) => r.WORK_STATUS !== "C");
  const ageOf = (r: TaskStatusBoardRow) => Math.floor((Date.now() - new Date(r.ASSIGNED_DATE).getTime()) / 86400000);
  const ageing = [
    { name: "0-2 days", min: -Infinity, max: 2 },
    { name: "3-7 days", min: 3, max: 7 },
    { name: "8-14 days", min: 8, max: 14 },
    { name: "15+ days", min: 15, max: Infinity },
  ].map((b) => ({ name: b.name, count: open.filter((r) => ageOf(r) >= b.min && ageOf(r) <= b.max).length }));

  const donut = (list: { id?: string; name: string; value: number; color: string }[], key?: Key) => (
    <PieChart>
      <Pie data={list} dataKey="value" nameKey="name" innerRadius="55%" outerRadius="80%"
        onClick={key ? click(key) : undefined} cursor={key ? "pointer" : "default"}>
        {list.map((d) => (
          <Cell key={d.name} fill={d.color} opacity={key && picks[key] && picks[key] !== d.id ? 0.3 : 1} />
        ))}
      </Pie>
      <Tooltip />
      <Legend />
    </PieChart>
  );

  // horizontal stacked bars by status
  const stacked = (list: any[], key: Key) => (
    <BarChart data={list} layout="vertical" margin={{ left: 10 }}>
      <CartesianGrid strokeDasharray="3 3" horizontal={false} />
      <XAxis type="number" allowDecimals={false} fontSize={12} />
      <YAxis type="category" dataKey="name" width={130} fontSize={11} interval={0} />
      <Tooltip />
      <Legend />
      {STATUS.map((s) => (
        <Bar key={s.id} dataKey={s.id} name={s.name} stackId="s" fill={s.color} onClick={click(key)} cursor="pointer">
          {list.map((d) => <Cell key={d.id} opacity={picks[key] && picks[key] !== d.id ? 0.3 : 1} />)}
        </Bar>
      ))}
    </BarChart>
  );
  const barHeight = (n: number) => Math.max(260, n * 32 + 60);

  const exportData = () => {
    if (!data.length) return toast.warning("No data to export");
    exportCSV(
      data.map((r) => ({
        Domain: r.PROJECT_NAME,
        Job: r.MODULE_NAME,
        Task: r.TASK_TITLE,
        Employee: staffName(r.EMP_ID),
        Allocation: allocOf(r),
        "Assigned Date": fmt(r.ASSIGNED_DATE),
        Status: statusName(r.WORK_STATUS),
        Hours: r.HOURS_LOGGED,
      })),
      "task-dashboard.csv",
    );
  };

  const hasFilter = from || to || Object.values(picks).some(Boolean);

  // slicer options come from the loaded data
  const slicer = (key: Key, title: string, label: (r: TaskStatusBoardRow) => string) => (
    <select aria-label={title} className={control} value={picks[key] ?? ""}
      onChange={(e) => setPicks((p) => ({ ...p, [key]: e.target.value || undefined }))}>
      <option value="">{title}: All</option>
      {[...new Map(rows.map((r) => [valueOf[key](r), label(r)])).entries()].map(([id, name]) => (
        <option key={id} value={id}>{name}</option>
      ))}
    </select>
  );

  return (
    <div className="min-h-full bg-[#f3f4f6] p-3 sm:p-4 space-y-3">
      {/* Slicers */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#e3e6ea] bg-white p-3">
        <select aria-label="Institution" className={control} value={instId}
          onChange={(e) => {
            setInstId(Number(e.target.value));
            sessionStorage.setItem("inst_id", e.target.value);
          }}>
          <option value={0}>Select Institution</option>
          {insts.map((i) => <option key={i.inst_id} value={i.inst_id}>{i.comp_name_display}</option>)}
        </select>
        {slicer("project", "Domain", (r) => r.PROJECT_NAME)}
        {slicer("module", "Job", (r) => `${r.MODULE_NAME} (${r.PROJECT_SNAME})`)}
        {slicer("emp", "Employee", (r) => staffName(r.EMP_ID))}
        {slicer("alloc", "Allocation", allocOf)}
        {slicer("status", "Status", (r) => statusName(r.WORK_STATUS))}
        <input type="date" aria-label="Assigned from" className={control} value={from} max={to || undefined}
          onChange={(e) => setFrom(e.target.value)} />
        <input type="date" aria-label="Assigned to" className={control} value={to} min={from || undefined}
          onChange={(e) => setTo(e.target.value)} />
        <button type="button" className={`${control} inline-flex items-center gap-1 disabled:opacity-50`}
          disabled={!hasFilter} onClick={() => { setPicks({}); setFrom(""); setTo(""); }}>
          <RotateCcw size={14} /> Reset
        </button>
        <button type="button" className={`${control} inline-flex items-center gap-1 ml-auto`} onClick={exportData}>
          <Download size={14} /> Export CSV
        </button>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
        {kpis.map((k) => (
          <div key={k.label} className="rounded-xl border border-[#e3e6ea] border-t-4 border-t-[#24a7f8] bg-white p-3 shadow-sm">
            <div className="text-xs text-gray-500">{k.label}</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-slate-800">{k.value}</div>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="py-16 text-center text-sm text-gray-500">Loading…</div>
      ) : !data.length ? (
        <div className="py-16 text-center text-sm text-gray-500">No tasks for these filters.</div>
      ) : (
        <>
          <p className="text-xs text-gray-500">Click a chart segment to filter the page. Click it again to clear.</p>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
            <Card title="Task status">{donut(statusData, "status")}</Card>
            <Card title="Allocation">{donut(allocData, "alloc")}</Card>
            <Card title="Timesheet verification (entries)">{donut(verifyData)}</Card>

            <Card title="Tasks by domain" height={barHeight(domains.length)}>{stacked(domains, "project")}</Card>
            <Card title="Tasks by job" height={barHeight(jobs.length)}>{stacked(jobs, "module")}</Card>
            <Card title="Tasks by employee" height={barHeight(employees.length)}>{stacked(employees, "emp")}</Card>

            <Card title="Assigned trend" wide>
              <AreaChart data={trend}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" fontSize={11} />
                <YAxis allowDecimals={false} fontSize={12} />
                <Tooltip />
                <Area type="monotone" dataKey="count" name="Assigned" stroke="#24a7f8" fill="#cde9fd" />
              </AreaChart>
            </Card>
            <Card title="Open tasks by age (since assigned)">
              <BarChart data={ageing}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" fontSize={11} />
                <YAxis allowDecimals={false} fontSize={12} />
                <Tooltip />
                <Bar dataKey="count" name="Open tasks" fill="#f2994a" />
              </BarChart>
            </Card>

            <Card title="Hours logged by employee" wide>
              <BarChart data={[...employees].filter((e) => !picks.emp || e.id === picks.emp).sort((a, b) => b.hours - a.hours).slice(0, 15)}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" fontSize={11} />
                <YAxis fontSize={12} />
                <Tooltip />
                <Bar dataKey="hours" name="Hours" fill="#2f80ed" onClick={click("emp")} cursor="pointer" />
              </BarChart>
            </Card>
          </div>

          {/* Detail table */}
          <div className="max-h-[360px] overflow-auto rounded-xl border border-[#e3e6ea] bg-white">
            <table className="w-full min-w-[760px] border-collapse text-sm">
              <thead className="sticky top-0 bg-[#f5f7f9]">
                <tr>
                  {["Domain", "Job", "Task", "Employee", "Allocation", "Assigned", "Status", "Hours"].map((h) => (
                    <th key={h} className="px-2.5 py-2 text-left font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.map((r) => (
                  <tr key={`${r.PROJECT_ID}-${r.MODULE_ID}-${r.TASK_ID}-${r.EMP_ID}`} className="border-t border-[#e3e6ea]">
                    <td className="px-2.5 py-2">{r.PROJECT_SNAME}</td>
                    <td className="px-2.5 py-2">{r.MODULE_SNAME}</td>
                    <td className="px-2.5 py-2">{r.TASK_TITLE}</td>
                    <td className="px-2.5 py-2">{staffName(r.EMP_ID)}</td>
                    <td className="px-2.5 py-2">{allocOf(r)}</td>
                    <td className="px-2.5 py-2 whitespace-nowrap">{fmt(r.ASSIGNED_DATE)}</td>
                    <td className="px-2.5 py-2">{statusName(r.WORK_STATUS)}</td>
                    <td className="px-2.5 py-2 tabular-nums">{Number(r.HOURS_LOGGED).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};

export default TaskDashboard;