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
  Records: T; 
}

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

const CONTROLLER = "Project";

// project_status : Y / N
// live_tag       : Y = live, N = deleted (soft delete)

export interface ProjectItem {
  inst_id: number;
  div_id: number;
  project_id: number;
  project_name: string;
  project_manager_id: string | null;
  start_date: string | null; // yyyy-MM-dd
  project_status: string;
  remarks: string | null;
  live_tag: string;
  entry_date: string | null;
  user_id: string;
  updated_date: string | null;
  updated_user_id: string | null;
  project_sname: string;
}

// ================= LIST / GET =================

export interface ProjectListParams {
  inst_id: number;
  div_id: number;
  project_status?: string;
  search?: string;
  include_inactive?: boolean;
}

export const fetchProjectList = (p: ProjectListParams) =>
  callList<ProjectItem>(CONTROLLER, "GetProjectList", p);

export const fetchProject = async (inst_id: number, div_id: number, project_id: number) => {
  const rows = await callList<ProjectItem>(CONTROLLER, "GetProject", { inst_id, div_id, project_id });
  return rows[0] ?? null;
};

// ================= INSERT / UPDATE / DELETE =================

export interface SaveProjectPayload {
  inst_id: number;
  div_id: number;
  project_id?: number; // update only
  project_name: string;
  project_manager_id: string;
  start_date: string | null; // yyyy-MM-dd
  project_status: string;
  remarks: string;
  user_id: string;
}

export const insertProject = (payload: SaveProjectPayload) =>
  callWrite(CONTROLLER, "InsertProject", payload);

export const updateProject = (payload: SaveProjectPayload) =>
  callWrite(CONTROLLER, "UpdateProject", payload);

export interface DeleteProjectPayload {
  inst_id: number;
  div_id: number;
  project_id: number;
  user_id: string;
}

export const deleteProject = (payload: DeleteProjectPayload) =>
  callWrite(CONTROLLER, "DeleteProject", payload);
