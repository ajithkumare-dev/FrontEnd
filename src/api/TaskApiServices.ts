import axios from "axios";
import appConfig from "../config/appConfig";
import aesEncryptionService from "../utils/aesEncryptionService";
import {
  headers,
  buildTransactionRequestBody,
  type ApiResponse,
} from "./ProjectApiService";

// ================= COMMON RESPONSE HANDLER =================

const handleApiResponse = <T>(decrypted: ApiResponse<T>): T => {
  if (!decrypted) throw new Error("Empty response");

  if (decrypted.Result === "-1") {
    throw new Error(decrypted.Message || "Server error");
  }
  return decrypted.Records;
};

// ================= TASK SERVICES =================

export type TaskPriority = "Low" | "Medium" | "High";

export type InsertTaskRequest = {
  INST_ID: number;
  DIV_ID: number;
  PROJECT_ID: number;
  MODULE_ID: number;
  TASK_ID: number;
  TASK_TITLE: string;
  TASK_DESCRIPTION?: string;
  PRIORITY?: TaskPriority; // defaults to "Medium" in the stored procedure
  APPROVER_BY: string; // PM / Team Leader user id
  DEADLINE_DATE: string; // yyyy-MM-dd
  USER_ID: string;
};

export type UpdateTaskRequest = {
  INST_ID: number;
  DIV_ID: number;
  PROJECT_ID: number;
  MODULE_ID: number;
  TASK_ID: number;
  // Omitted / undefined means "leave unchanged".
  TASK_TITLE?: string;
  TASK_DESCRIPTION?: string;
  // Set true to explicitly clear TASK_DESCRIPTION to NULL.
  ClearDescription?: boolean;
  PRIORITY?: TaskPriority;
  APPROVER_BY?: string;
  DEADLINE_DATE?: string; // yyyy-MM-dd
  UPDATED_USER_ID: string;
};

export type DeleteTaskRequest = {
  INST_ID: number;
  DIV_ID: number;
  PROJECT_ID: number;
  MODULE_ID: number;
  TASK_ID: number;
};

export type GetTaskListRequest = {
  INST_ID: number;
  DIV_ID?: number;
  PROJECT_ID?: number;
  MODULE_ID?: number;
  PRIORITY?: TaskPriority;
  APPROVER_BY?: string;
  DEADLINE_FROM?: string; // yyyy-MM-dd
  DEADLINE_TO?: string; // yyyy-MM-dd
};

export interface TaskResponse {
  INST_ID: number;
  DIV_ID: number;
  PROJECT_ID: number;
  MODULE_ID: number;
  TASK_ID: number;
  TASK_TITLE: string;
  TASK_DESCRIPTION?: string;
  PRIORITY: TaskPriority;
  APPROVER_BY: string;
  DEADLINE_DATE: string;
  ENTRY_DATE: string;
  USER_ID: string;
  UPDATED_DATE?: string;
  UPDATED_USER_ID?: string;
  MACHINE_IP?: string;
}

export const insertTask = async (
  reqBody: InsertTaskRequest,
): Promise<string> => {
  try {
    const response = await axios.post(
      `${appConfig.ASM_API_BASE_URL}/Task/InsertTask`,
      buildTransactionRequestBody(reqBody),
      { headers },
    );

    const decryptedObj = aesEncryptionService.decryptData(
      response.data.encryptedBody,
    ) as ApiResponse<null>;

    handleApiResponse(decryptedObj);
    return decryptedObj.Message;
  } catch (error: any) {
    console.error("insertTask error:", error);
    throw new Error(error.message || "Failed to insert task");
  }
};

export const updateTask = async (
  reqBody: UpdateTaskRequest,
): Promise<string> => {
  try {
    const response = await axios.post(
      `${appConfig.ASM_API_BASE_URL}/Task/UpdateTask`,
      buildTransactionRequestBody(reqBody),
      { headers },
    );

    const decryptedObj = aesEncryptionService.decryptData(
      response.data.encryptedBody,
    ) as ApiResponse<null>;

    handleApiResponse(decryptedObj);
    return decryptedObj.Message;
  } catch (error: any) {
    console.error("updateTask error:", error);
    throw new Error(error.message || "Failed to update task");
  }
};

export const deleteTask = async (
  reqBody: DeleteTaskRequest,
): Promise<string> => {
  try {
    const response = await axios.post(
      `${appConfig.ASM_API_BASE_URL}/Task/DeleteTask`,
      buildTransactionRequestBody(reqBody),
      { headers },
    );

    const decryptedObj = aesEncryptionService.decryptData(
      response.data.encryptedBody,
    ) as ApiResponse<null>;

    handleApiResponse(decryptedObj);
    return decryptedObj.Message;
  } catch (error: any) {
    console.error("deleteTask error:", error);
    throw new Error(error.message || "Failed to delete task");
  }
};

export const getTaskList = async (
  reqBody: GetTaskListRequest,
): Promise<TaskResponse[]> => {
  try {
    const response = await axios.post(
      `${appConfig.ASM_API_BASE_URL}/Task/GetTaskList`,
      buildTransactionRequestBody(reqBody),
      { headers },
    );

    const decryptedObj = aesEncryptionService.decryptData(
      response.data.encryptedBody,
    ) as ApiResponse<TaskResponse[]>;

    return handleApiResponse(decryptedObj);
  } catch (error: any) {
    console.error("getTaskList error:", error);
    return [];
  }
};
