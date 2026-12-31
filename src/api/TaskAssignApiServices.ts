import { callApi, type ApiResponse, type HttpMethod } from "../apimethod/apiClient";
import aesEncryptionService from "../utils/aesEncryptionService";

const CONTROLLER = "TaskAssignment";

// ================= TYPES (mirror the C# models) =================

export interface TaskAssignmentDtItem {
  EMP_ID: string;
}

export type InsertTaskAssignmentRequest = {
  INST_ID: number;
  DIV_ID: number;
  DOMAIN_ID: number;
  JOB_ID: number;
  TASK_TITLE: string;
  TASK_ASSIGNED_BY: string;
  ASSIGNED_DATE?: string | null; // yyyy-MM-dd
  USER_ID: string;
  Details: TaskAssignmentDtItem[];
  TASK_ID: number;
};

export type UpdateTaskAssignmentRequest = {
  INST_ID: number;
  DIV_ID: number;
  DOMAIN_ID: number;
  JOB_ID: number;
  TASK_ID: number;
  TASK_TITLE: string;
  ASSIGNED_DATE: string;
  Details: TaskAssignmentDtItem[]; // full list - employees missing here are removed
  UPDATED_USER_ID: string;
};

export type UpdateTaskAssignmentProgressRequest = {
  INST_ID: number;
  DIV_ID: number;
  DOMAIN_ID: number;
  JOB_ID: number;
  TASK_ID: number;
  EMP_ID: string;
  TASK_STATUS: "P" | "I" | "C";
  COMPLETION_PERCENT: number;
  UPDATED_USER_ID: string;
};

export type DeleteTaskAssignmentRequest = {
  INST_ID: number;
  DIV_ID: number;
  DOMAIN_ID: number;
  JOB_ID: number;
  TASK_ID: number;
};

export type GetTaskAssignmentRequest = DeleteTaskAssignmentRequest;

export type ListTaskAssignmentRequest = {
  INST_ID: number;
  DIV_ID: number;
  DOMAIN_ID?: number | null;
  JOB_ID?: number | null;
  TASK_ID?: number | null;
  EMP_ID?: string | null;
  TASK_STATUS?: string | null;
};

export interface TaskAssignmentHdResponse {
  INST_ID: number;
  DIV_ID: number;
  DOMAIN_ID: number;
  JOB_ID: number;
  TASK_ID: number;
  ASSIGNMENT_ID: number;
  APPROVER_ASSIGNED_BY: string;
  ASSIGNED_DATE: string;
  ENTRY_DATE: string;
  USER_ID: string;
  UPDATED_DATE?: string;
  UPDATED_USER_ID?: string;
  MACHINE_IP?: string;
}

export interface TaskAssignmentDtResponse {
  INST_ID: number;
  DIV_ID: number;
  DOMAIN_ID: number;
  JOB_ID: number;
  TASK_ID: number;
  ASSIGNMENT_ID: number;
  EMP_ID: string;
  ASSIGNMENT_STATUS: string;
  COMPLETION_PCT: number;
  COMPLETED_DATE?: string | null;
  ENTRY_DATE: string;
  USER_ID: string;
  UPDATED_DATE?: string;
  UPDATED_USER_ID?: string;
  MACHINE_IP?: string;
}

export interface TaskAssignmentResponse {
  Header: TaskAssignmentHdResponse;
  Details: TaskAssignmentDtResponse[];
}

// One row per employee; the screen groups rows by domain, job and task.
export interface TaskAssignmentListResponse {
  INST_ID: number;
  DIV_ID: number;
  DOMAIN_ID: number;
  JOB_ID: number;
  TASK_ID: number;
  TASK_TITLE: string;
  STAFF_ID: string;
  TASK_ASSIGNED_BY: string;
  ASSIGNED_DATE: string;
  TASK_STATUS: string; // P | I | C
  COMPLETION_PERCENT: number;
  COMPLETED_DATE?: string | null;
}

export type BoardStatus = "P" | "I" | "C";

export type TaskStatusBoardRequest = {
  INST_ID: number;
  DIV_ID: number;
  DOMAIN_ID?: number | null;
  JOB_ID?: number | null;
  TASK_ID?: number | null;
  EMP_ID?: string | null;
  FROM_DATE?: string | null; // yyyy-MM-dd (assigned date)
  TO_DATE?: string | null;
};

export interface TaskStatusBoardRow {
  DOMAIN_ID: number;
  DOMAIN_NAME: string; // name fields are unchanged in the C# TaskStatusBoardRow
  DOMAIN_SNAME: string;
  JOB_ID: number;
  JOB_NAME: string;
  JOB_SNAME: string;
  TASK_ID: number;
  TASK_TITLE: string;
  EMP_ID: string;
  TASK_ASSIGNED_BY: string;
  ASSIGNED_DATE: string;
  WORK_STATUS: BoardStatus;
  ASSIGN_STATUS: BoardStatus;
  HOURS_LOGGED: number;
  ENTRY_COUNT: number;
  VERIFIED_COUNT: number;
  PENDING_COUNT: number;
  REJECTED_COUNT: number;
  NOT_SUBMITTED_COUNT: number;
  VERIFY_STATUS: "R" | "P" | "N" | "V" | null; // AsmTxDailyactivityhd summary
}

export type BulkTaskStatusRequest = {
  INST_ID: number;
  DIV_ID: number;
  TASK_STATUS: BoardStatus;
  UPDATED_USER_ID: string;
  Items: { DOMAIN_ID: number; JOB_ID: number; TASK_ID: number; EMP_ID: string }[];
};

// ================= HELPERS =================

// Calls the API and throws with the server's message on HTTP errors.
const send = async <T>(
  method: HttpMethod,
  action: string,
  body: object,
): Promise<ApiResponse<T>> => {
  let res: ApiResponse<T>;
  try {
    res = await callApi<T>(method, CONTROLLER, action, body);
  } catch (error: any) {
    const encrypted = error?.response?.data?.encryptedBody;
    if (encrypted) {
      const decrypted = aesEncryptionService.decryptData(encrypted) as ApiResponse<null>;
      throw new Error(decrypted?.Message || "Server error");
    }
    throw new Error(error.message || "Request failed");
  }
  if (!res) throw new Error("Empty response");
  return res;
};

// "1" is success; anything else is shown as an error
const ensureSuccess = async <T>(
  method: HttpMethod,
  action: string,
  body: object,
): Promise<ApiResponse<T>> => {
  const res = await send<T>(method, action, body);
  if (res.Result !== "1") throw new Error(res.Message || "Request failed");
  return res;
};

// ================= INSERT / UPDATE / DELETE =================

export const insertTaskAssignment = async (
  reqBody: InsertTaskAssignmentRequest,
): Promise<{ message: string; taskId: number }> => {
  const res = await ensureSuccess<{ TASK_ID: number }>("post", "InsertTaskAssignment", reqBody);
  return { message: res.Message, taskId: Number(res.Records?.TASK_ID) };
};

export const updateTaskAssignment = async (reqBody: UpdateTaskAssignmentRequest) =>
  (await ensureSuccess<null>("put", "UpdateTaskAssignment", reqBody)).Message;

export const updateTaskAssignmentProgress = async (reqBody: UpdateTaskAssignmentProgressRequest) =>
  (await ensureSuccess<null>("put", "UpdateTaskAssignmentProgress", reqBody)).Message;

export const bulkUpdateTaskStatus = async (reqBody: BulkTaskStatusRequest) =>
  (await ensureSuccess<{ UPDATED: number }>("put", "BulkUpdateTaskStatus", reqBody)).Message;

export const deleteTaskAssignment = async (reqBody: DeleteTaskAssignmentRequest) =>
  (await ensureSuccess<null>("delete", "DeleteTaskAssignment", reqBody)).Message;

// ================= GET / LIST =================

// Returns null when the assignment does not exist ("0" result).
export const getTaskAssignment = async (
  reqBody: GetTaskAssignmentRequest,
): Promise<TaskAssignmentResponse | null> => {
  const res = await send<TaskAssignmentResponse>("get", "GetTaskAssignment", reqBody);
  if (res.Result === "-1") throw new Error(res.Message || "Server error");
  return res.Result === "0" ? null : res.Records;
};

export const listTaskAssignments = async (
  reqBody: ListTaskAssignmentRequest,
): Promise<TaskAssignmentListResponse[]> => {
  const res = await send<TaskAssignmentListResponse[]>("get", "ListTaskAssignment", reqBody);
  if (res.Result === "-1") throw new Error(res.Message || "Server error");
  return res.Records ?? [];
};

export const listTaskStatusBoard = async (
  reqBody: TaskStatusBoardRequest,
): Promise<TaskStatusBoardRow[]> =>
  (await ensureSuccess<TaskStatusBoardRow[]>("get", "ListTaskStatusBoard", reqBody)).Records ?? [];