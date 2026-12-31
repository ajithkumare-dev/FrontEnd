import axios from "axios";
import aesEncryptionService from "../utils/aesEncryptionService";
import appConfig from "../config/appConfig";

export const headers = {
  "Content-Type": "application/json",
  "API-ClientID": appConfig.ASMAPI_ClientID,
  "API-ClientSecret": appConfig.ASM_API_ClientSecret,
  Accept: "application/json",
};

export const buildTransactionRequestBody = (payload: object) => ({
  application: appConfig.ASM_APP_NAME,
  date: new Date().toISOString().split("T")[0],
  encryptedBody: aesEncryptionService.encryptData(payload),
});

// ================= COMMON RESPONSE TYPE =================

export interface ApiResponse<T> {
  Result: string; // "1" | "0" | "-1"
  Message: string;
  Data: T;
}

// ================= SHARED HELPERS (also used by TimeSheetApiService) =================

export interface ActWriteOutcome {
  ok: boolean;
  message: string;
  newId: number;
}

export const callApi = async <T>(
  controller: string,
  action: string,
  payload: object
): Promise<ApiResponse<T>> => {
  const response = await axios.post(
    `${appConfig.ASM_API_BASE_URL}/${controller}/${action}`,
    buildTransactionRequestBody(payload),
    { headers }
  );
  return aesEncryptionService.decryptData(response.data.encryptedBody) as ApiResponse<T>;
};

export const callList = async <T>(controller: string, action: string, payload: object): Promise<T[]> => {
  try {
    const res = await callApi<T[]>(controller, action, payload);
    return res?.Result === "1" ? res.Data ?? [] : [];
  } catch (error) {
    console.error(`${action} error:`, error);
    return [];
  }
};

export const callWrite = async (controller: string, action: string, payload: object): Promise<ActWriteOutcome> => {
  try {
    const res = await callApi<{ NewId: number }>(controller, action, payload);
    return { ok: res?.Result === "1", message: res?.Message || "", newId: res?.Data?.NewId ?? 0 };
  } catch (error: any) {
    console.error(`${action} error:`, error);
    const body = error?.response?.data;
    let message = "Something went wrong";
    try {
      if (body?.encryptedBody) {
        message = (aesEncryptionService.decryptData(body.encryptedBody) as any)?.Message || message;
      } else if (typeof body === "string" && body) {
        message = body;
      }
    } catch { /* keep default */ }
    return { ok: false, message, newId: 0 };
  }
};

const CONTROLLER = "AssignedTaskEntry";

// Task status (AsmTxTaskCompletionhd.task_status) is stored as a single letter
export type TaskStatus = "P" | "I" | "C";
export const TASK_STATUS_OPTIONS: { code: TaskStatus; label: string }[] = [
  { code: "P", label: "Pending" },
  { code: "I", label: "In Progress" },
  { code: "C", label: "Completed" },
];
export const taskStatusLabel = (code?: string) =>
  TASK_STATUS_OPTIONS.find((s) => s.code === code)?.label ?? "Pending";

// Entries (add / update / delete) and the status are locked when
// AsmTxTaskAssignment.task_status (returned as lock_status) is this value
export const LOCKED_TASK_STATUS = "C";

// A task is identified by domain + job + task id (for the logged-in employee)
export interface TaskKey {
  domain_id: number;
  job_id: number;
  task_id: number;
}

// ================= TASK TYPE DROPDOWN =================

export interface ActTaskType {
  task_type_id: number;
  task_type_name: string;
}

export const fetchActTaskTypes = (inst_id: number, div_id: number, domain_id: number, job_id: number) =>
  callList<ActTaskType>(CONTROLLER, "GetTaskTypes", { inst_id, div_id, domain_id, job_id });

// ================= MY ASSIGNED TASKS =================

export interface ActMyTask extends TaskKey {
  domain_name: string;
  domain_sname: string;
  job_name: string;
  job_sname: string;
  task_title: string;
  task_assigned_by: string;
  assigned_date: string;
  task_status: string; // employee's status (AsmTxTaskCompletionhd): P / I / C
  lock_status: string; // AsmTxTaskAssignment.task_status: "C" = locked
  completion_pct: number;
  hours_logged: number;
}

export const fetchActMyTasks = (inst_id: number, div_id: number, emp_id: string) =>
  callList<ActMyTask>(CONTROLLER, "GetMyTasks", { inst_id, div_id, emp_id });

// ================= WORK ENTRIES =================

export interface ActTaskEntry {
  entry_id: number;
  entry_task_description: string;
  task_type_id: number;
  task_type_name: string;
  start_time: string;
  end_time: string;
  total_hours: number;
  remarks: string;
  activity_date: string;
}

export const fetchActTaskEntries = (
  inst_id: number,
  div_id: number,
  emp_id: string,
  domain_id: number,
  job_id: number,
  task_id: number
) => callList<ActTaskEntry>(CONTROLLER, "GetTaskEntries", { inst_id, div_id, emp_id, domain_id, job_id, task_id });

export interface AddActTaskEntryPayload extends TaskKey {
  inst_id: number;
  div_id: number;
  emp_id: string;
  task_type_id: number;
  entry_task_description: string;
  start_time: string; // HH:mm
  end_time: string; // HH:mm
  remarks: string;
  activity_date: string; // yyyy-MM-dd (must be today)
  user_id: string;
}

export const addActTaskEntry = (payload: AddActTaskEntryPayload) =>
  callWrite(CONTROLLER, "AddTaskEntry", payload);

export interface UpdateActTaskEntryPayload extends AddActTaskEntryPayload {
  entry_id: number;
}

export const updateActTaskEntry = (payload: UpdateActTaskEntryPayload) =>
  callWrite(CONTROLLER, "UpdateTaskEntry", payload);

export interface DeleteActTaskEntryPayload extends TaskKey {
  inst_id: number;
  div_id: number;
  emp_id: string;
  entry_id: number;
}

export const deleteActTaskEntry = (payload: DeleteActTaskEntryPayload) =>
  callWrite(CONTROLLER, "DeleteTaskEntry", payload);

// ================= TASK STATUS (AsmTxTaskCompletionhd) =================

export interface UpdateActTaskStatusPayload extends TaskKey {
  inst_id: number;
  div_id: number;
  emp_id: string;
  task_status: TaskStatus;
  user_id: string;
}

export const updateActTaskStatus = (payload: UpdateActTaskStatusPayload) =>
  callWrite(CONTROLLER, "UpdateTaskStatus", payload);