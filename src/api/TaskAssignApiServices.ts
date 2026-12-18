import axios from "axios";
import appConfig from "../config/appConfig";
import aesEncryptionService from "../utils/aesEncryptionService";
import {
  headers,
  buildTransactionRequestBody,
  type ApiResponse,
} from "./ProjectApiService";

// ================= TYPES (mirror the C# models) =================

export interface TaskAssignmentDtItem {
  EMP_ID: string;
}

export type InsertTaskAssignmentRequest = {
  INST_ID: number;
  DIV_ID: number;
  PROJECT_ID: number;
  MODULE_ID: number;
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
  PROJECT_ID: number;
  MODULE_ID: number;
  TASK_ID: number;
  TASK_TITLE: string;
  ASSIGNED_DATE: string;
  Details: TaskAssignmentDtItem[]; // full list - employees missing here are removed
  UPDATED_USER_ID: string;
};

export type UpdateTaskAssignmentProgressRequest = {
  INST_ID: number;
  DIV_ID: number;
  PROJECT_ID: number;
  MODULE_ID: number;
  TASK_ID: number;
  EMP_ID: string;
  TASK_STATUS: "P" | "I" | "C";
  COMPLETION_PERCENT: number;
  UPDATED_USER_ID: string;
};

export type DeleteTaskAssignmentRequest = {
  INST_ID: number;
  DIV_ID: number;
  PROJECT_ID: number;
  MODULE_ID: number;
  TASK_ID: number;
};

export type GetTaskAssignmentRequest = DeleteTaskAssignmentRequest;

export type ListTaskAssignmentRequest = {
  INST_ID: number;
  DIV_ID: number;
  PROJECT_ID?: number | null;
  MODULE_ID?: number | null;
  TASK_ID?: number | null;
  EMP_ID?: string | null;
  TASK_STATUS?: string | null;
};

export interface TaskAssignmentHdResponse {
  INST_ID: number;
  DIV_ID: number;
  PROJECT_ID: number;
  MODULE_ID: number;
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
  PROJECT_ID: number;
  MODULE_ID: number;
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

// One row per employee; the screen groups rows by ASSIGNMENT_ID.
export interface TaskAssignmentListResponse {
  INST_ID: number;
  DIV_ID: number;
  PROJECT_ID: number;
  MODULE_ID: number;
  TASK_ID: number;
  TASK_TITLE: string;
  STAFF_ID: string;
  TASK_ASSIGNED_BY: string;
  ASSIGNED_DATE: string;
  TASK_STATUS: string; // P | I | C
  COMPLETION_PERCENT: number;
  COMPLETED_DATE?: string | null;
}

// ================= HELPERS =================

// Posts an encrypted request and returns the decrypted envelope.
// The API returns HTTP 500 with an encrypted body on server errors, so the
// message is read from that body when it is available.
const post = async <T>(
  endpoint: string,
  body: object,
): Promise<ApiResponse<T>> => {
  try {
    const response = await axios.post(
      `${appConfig.ASM_API_BASE_URL}/TaskAssignment/${endpoint}`,
      buildTransactionRequestBody(body),
      { headers },
    );
    return aesEncryptionService.decryptData(
      response.data.encryptedBody,
    ) as ApiResponse<T>;
  } catch (error: any) {
    const encrypted = error?.response?.data?.encryptedBody;
    if (encrypted) {
      const decrypted = aesEncryptionService.decryptData(
        encrypted,
      ) as ApiResponse<null>;
      throw new Error(decrypted?.Message || "Server error");
    }
    throw new Error(error.message || "Request failed");
  }
};

// Write operations: "1" is success. "0" is a business failure raised by the
// stored procedure (assignment not found, invalid data) and is shown as an error.
const ensureSuccess = <T>(decrypted: ApiResponse<T>): ApiResponse<T> => {
  if (!decrypted) throw new Error("Empty response");
  if (decrypted.Result !== "1") {
    throw new Error(decrypted.Message || "Request failed");
  }
  return decrypted;
};

// ================= TASK ASSIGNMENT SERVICES =================

export const insertTaskAssignment = async (
   reqBody: InsertTaskAssignmentRequest,
): Promise<{ message: string; taskId: number }> => {
  const decrypted = ensureSuccess(
    await post<{ TASK_ID: number }>("InsertTaskAssignment", reqBody),
  );
  return {
    message: decrypted.Message,
    taskId: Number(decrypted.Records?.TASK_ID),
  };
};

export const updateTaskAssignment = async (
    reqBody: UpdateTaskAssignmentRequest,
): Promise<string> =>
  ensureSuccess(await post<null>("UpdateTaskAssignment", reqBody)).Message;


export const updateTaskAssignmentProgress = async (
  reqBody: UpdateTaskAssignmentProgressRequest,
): Promise<string> =>
  ensureSuccess(await post<null>("UpdateTaskAssignmentProgress", reqBody)).Message;

export const deleteTaskAssignment = async (
  reqBody: DeleteTaskAssignmentRequest,
): Promise<string> =>
  ensureSuccess(await post<null>("DeleteTaskAssignment", reqBody)).Message;

// Returns null when the assignment does not exist ("0" result).
export const getTaskAssignment = async (
  reqBody: GetTaskAssignmentRequest,
): Promise<TaskAssignmentResponse | null> => {
  const decrypted = await post<TaskAssignmentResponse>(
    "GetTaskAssignment",
    reqBody,
  );
  if (!decrypted) throw new Error("Empty response");
  if (decrypted.Result === "-1") {
    throw new Error(decrypted.Message || "Server error");
  }
  if (decrypted.Result === "0") return null;
  return decrypted.Records;
};

export const listTaskAssignments = async (
  reqBody: ListTaskAssignmentRequest,
): Promise<TaskAssignmentListResponse[]> => {
  const decrypted = await post<TaskAssignmentListResponse[]>(
    "ListTaskAssignment",
    reqBody,
  );
  if (!decrypted) throw new Error("Empty response");
  if (decrypted.Result === "-1") {
    throw new Error(decrypted.Message || "Server error");
  }
  return decrypted.Records ?? [];
};

export type BoardStatus = "P" | "I" | "C";

export type TaskStatusBoardRequest = {
  INST_ID: number;
  DIV_ID: number;
  PROJECT_ID?: number | null;
  MODULE_ID?: number | null;
  TASK_ID?: number | null;
  EMP_ID?: string | null;
  FROM_DATE?: string | null; // yyyy-MM-dd (assigned date)
  TO_DATE?: string | null;
};

export interface TaskStatusBoardRow {
  PROJECT_ID: number;
  PROJECT_NAME: string;
  PROJECT_SNAME: string;
  MODULE_ID: number;
  MODULE_NAME: string;
  MODULE_SNAME: string;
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
  Items: { PROJECT_ID: number; MODULE_ID: number; TASK_ID: number; EMP_ID: string }[];
};

export const listTaskStatusBoard = async (
  reqBody: TaskStatusBoardRequest,
): Promise<TaskStatusBoardRow[]> => {
  const decrypted = await post<TaskStatusBoardRow[]>("ListTaskStatusBoard", reqBody);
  if (!decrypted) throw new Error("Empty response");
  if (decrypted.Result !== "1") throw new Error(decrypted.Message || "Request failed");
  return decrypted.Records ?? [];
};

export const bulkUpdateTaskStatus = async (
  reqBody: BulkTaskStatusRequest,
): Promise<string> =>
  ensureSuccess(await post<{ UPDATED: number }>("BulkUpdateTaskStatus", reqBody)).Message;