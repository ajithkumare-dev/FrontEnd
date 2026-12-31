import { callList, callWrite, type WriteMethod } from "../apimethod/apiClient";

const CONTROLLER = "Task";

// ================= TYPES =================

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

// Tasks.tsx expects a message on success and a thrown Error on failure
const write = async (
  method: WriteMethod,
  action: string,
  reqBody: object,
  fallback: string,
): Promise<string> => {
  const outcome = await callWrite(method, CONTROLLER, action, reqBody);
  if (!outcome.ok) throw new Error(outcome.message || fallback);
  return outcome.message;
};

// ================= INSERT / UPDATE / DELETE =================

export const insertTask = (reqBody: InsertTaskRequest) =>
  write("post", "InsertTask", reqBody, "Failed to insert task");

export const updateTask = (reqBody: UpdateTaskRequest) =>
  write("put", "UpdateTask", reqBody, "Failed to update task");

export const deleteTask = (reqBody: DeleteTaskRequest) =>
  write("delete", "DeleteTask", reqBody, "Failed to delete task");

// ================= LIST =================

export const getTaskList = (reqBody: GetTaskListRequest) =>
  callList<TaskResponse>(CONTROLLER, "GetTaskList", reqBody);