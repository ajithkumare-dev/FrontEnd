import axios from "axios";
import aesEncryptionService from "../utils/aesEncryptionService";
import appConfig from "../config/appConfig";
import { type StaffDetailsRow } from "./TransactionApiService";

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


const CONTROLLER = "DomainTaskMapping";

export interface MappingKey {
  INST_ID: number;
  DIV_ID: number;
  PROJECT_ID?: number;
  MODULE_ID?: number;
}

export interface MappingRow {
  PROJECT_ID: number;
  PROJECT_NAME: string;
  MODULE_ID: number;
  MODULE_NAME: string;
  STAFF_ID: string;
}

export const listDomainTaskMapping = async (key: MappingKey): Promise<MappingRow[]> => {
  const res = await callApi<MappingRow[]>(CONTROLLER, "List", key);
  if (res?.Result !== "1") throw new Error(res?.Message || "Request failed");
  return res.Data ?? [];
};

export const saveDomainTaskMapping = (p: MappingKey & { STAFF_IDS: string[]; USER_ID: string }) =>
  callWrite(CONTROLLER, "Save", p);

export const deleteDomainTaskMapping = (p: MappingKey & { USER_ID: string }) =>
  callWrite(CONTROLLER, "Delete", p);

export const fetchMappingStaff = async (p: { INST_ID: number; DIV_ID: number }): Promise<StaffDetailsRow[]> => {
  const res = await callApi<StaffDetailsRow[]>("TaskAssignment", "GetStaffDetails", p);
  if (res?.Result !== "1") throw new Error(res?.Message || "Request failed");
  return res.Records ?? [];
};