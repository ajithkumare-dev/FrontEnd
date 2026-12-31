import axios from "axios";
import appConfig from "../config/appConfig";
import aesEncryptionService from "../utils/aesEncryptionService";
import {
  headers,
  buildTransactionRequestBody,
  type ApiResponse,
} from "./DomainApiService";

// ================= COMMON REQUEST / RESPONSE HANDLER =================

const postTask = async <T>(action: string, reqBody: object): Promise<ApiResponse<T>> => {
  const response = await axios.post(
    `${appConfig.ASM_API_BASE_URL}/Task/${action}`,
    buildTransactionRequestBody(reqBody),
    { headers },
  );

  const decrypted = aesEncryptionService.decryptData(
    response.data.encryptedBody,
  ) as ApiResponse<T>;

  if (!decrypted) throw new Error("Empty response");
  if (decrypted.Result !== "1") {
    throw new Error(decrypted.Message || "Request failed");
  }
  return decrypted;
};

// ================= TASK SERVICES =================

export type TaskPriority = "Low" | "Medium" | "High";

export type InsertTaskRequest = {
  INST_ID: number;
  DIV_ID: number;
  DOMAIN_ID: number;
  JOB_ID: number;
  TASK_ID: number;
  TASK_TITLE: string;
  TASK_DESCRIPTION?: string;
  PRIORITY?: TaskPriority; // defaults to "Medium" in the stored procedure
  DEADLINE_DATE: string; // yyyy-MM-dd
  USER_ID: string;
};

export type UpdateTaskRequest = {
  INST_ID: number;
  DIV_ID: number;
  DOMAIN_ID: number;
  JOB_ID: number;
  TASK_ID: number;
  // Omitted / undefined means "leave unchanged".
  TASK_TITLE?: string;
  TASK_DESCRIPTION?: string;
  // Set true to explicitly clear TASK_DESCRIPTION.
  ClearDescription?: boolean;
  PRIORITY?: TaskPriority;
  DEADLINE_DATE?: string; // yyyy-MM-dd
  UPDATED_USER_ID: string;
};

export type DeleteTaskRequest = {
  INST_ID: number;
  DIV_ID: number;
  DOMAIN_ID: number;
  JOB_ID: number;
  TASK_ID: number;
};

export type GetTaskListRequest = {
  INST_ID: number;
  DIV_ID?: number;
  DOMAIN_ID?: number;
  JOB_ID?: number;
  PRIORITY?: TaskPriority;
  DEADLINE_FROM?: string; // yyyy-MM-dd
  DEADLINE_TO?: string; // yyyy-MM-dd
};

export interface TaskResponse {
  INST_ID: number;
  DIV_ID: number;
  DOMAIN_ID: number;
  JOB_ID: number;
  TASK_ID: number;
  TASK_TITLE: string;
  TASK_DESCRIPTION?: string;
  PRIORITY: TaskPriority;
  DEADLINE_DATE: string;
  ENTRY_DATE: string;
  USER_ID: string;
  UPDATED_DATE?: string;
  UPDATED_USER_ID?: string;
  MACHINE_IP?: string;
}

const write = async (action: string, reqBody: object, fallback: string): Promise<string> => {
  try {
    return (await postTask<null>(action, reqBody)).Message;
  } catch (error: any) {
    console.error(`${action} error:`, error);
    throw new Error(error.message || fallback);
  }
};

export const insertTask = (reqBody: InsertTaskRequest) =>
  write("InsertTask", reqBody, "Failed to insert task");

export const updateTask = (reqBody: UpdateTaskRequest) =>
  write("UpdateTask", reqBody, "Failed to update task");

export const deleteTask = (reqBody: DeleteTaskRequest) =>
  write("DeleteTask", reqBody, "Failed to delete task");

export const getTaskList = async (
  reqBody: GetTaskListRequest,
): Promise<TaskResponse[]> => {
  try {
    return (await postTask<TaskResponse[]>("GetTaskList", reqBody)).Records ?? [];
  } catch (error: any) {
    console.error("getTaskList error:", error);
    return [];
  }
};