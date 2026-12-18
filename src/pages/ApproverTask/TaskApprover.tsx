import React, { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useLocation } from "react-router-dom";
import { fetchProjectList, type ProjectItem } from "../../api/ProjectApiService";
import {
  fetchInstitutionList,
  type InstitutionData,
} from "../../api/loginApiServices";
import TaskStatusBoard from "../../components/TaskAssignment/TaskStatusBoard";

const DEFAULT_DIV_ID = 1;

const TaskApprover: React.FC = () => {
  const [insts, setInsts] = useState<InstitutionData[]>([]);

  const [selectedinstId, setSelectedinstId] = useState(() => {
    const savedInstId = sessionStorage.getItem("inst_id");
    return savedInstId ? Number(savedInstId) : 1;
  });

  const [projects, setProjects] = useState<ProjectItem[]>([]);

  const location = useLocation();
  const path = location.pathname.replace("/", "");

  // ---------- institutions ----------

  useEffect(() => {
    loadInstitutions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  const handleInstitutionChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const instId = e.target.value === "" ? 0 : Number(e.target.value);
    setSelectedinstId(instId);
    sessionStorage.setItem("inst_id", String(instId));
  };

  // ---------- projects ----------

  useEffect(() => {
    if (selectedinstId === 0) {
      setProjects([]);
      return;
    }
    (async () => {
      try {
        const data = await fetchProjectList({
          inst_id: selectedinstId,
          div_id: DEFAULT_DIV_ID,
        });
        setProjects(data);
      } catch (error) {
        console.error("Failed to fetch projects", error);
        setProjects([]);
      }
    })();
  }, [selectedinstId]);

  // ---------- render ----------

  return (
    <div className="p-3 sm:p-4 lg:p-6 w-full mx-auto font-sans">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:flex-wrap lg:justify-between lg:items-center gap-3 mb-4">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 w-full lg:w-auto">
          {/* <h1 className="text-lg font-semibold text-slate-800">Task Approver</h1> */}
        </div>

        {/* Institution */}
        <div className="flex items-center gap-2 h-[41px] rounded-lg border border-gray-200 bg-white pl-3 sm:pl-4 pr-2 sm:pr-3 shadow-sm w-full lg:w-auto">
          <span className="text-sm text-gray-800 font-medium whitespace-nowrap">
            Institution
          </span>
          <span className="text-gray-200 hidden sm:inline">|</span>
          <div className="relative flex items-center flex-1 min-w-0">
            <select
              value={selectedinstId}
              onChange={handleInstitutionChange}
              className="appearance-none bg-transparent border-none text-sm text-gray-800 font-medium pr-6 py-0 focus:outline-none focus:ring-0 cursor-pointer w-full truncate"
            >
              <option value="0">Select Institution</option>
              {insts.map((p) => (
                <option key={p.inst_id} value={p.inst_id}>
                  {p.comp_name_display}
                </option>
              ))}
            </select>
            <ChevronDown
              size={14}
              className="absolute right-0 text-gray-400 pointer-events-none"
            />
          </div>
        </div>
      </div>

      {/* Status cards + filters + table */}
      <TaskStatusBoard
        instId={selectedinstId}
        divId={DEFAULT_DIV_ID}
        projects={projects}
      />
    </div>
  );
};

export default TaskApprover;