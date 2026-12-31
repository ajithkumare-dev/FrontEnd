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

export type HttpMethod = "get" | "post" | "put" | "delete";
export type WriteMethod = Exclude<HttpMethod, "get">;

export const callApi = async <T>(
  method: HttpMethod,
  controller: string,
  action: string,
  payload: object
): Promise<ApiResponse<T>> => {
  const request = buildTransactionRequestBody(payload);

  const response = await axios.request({
    method,
    url: `${appConfig.ASM_API_BASE_URL}/${controller}/${action}`,
    headers,
    // browsers cannot send a body with GET, so it goes in the query string
    ...(method === "get" ? { params: request } : { data: request }),
  });

  return aesEncryptionService.decryptData(response.data.encryptedBody) as ApiResponse<T>;
};

// SELECT -> GET
export const callList = async <T>(
  controller: string,
  action: string,
  payload: object
): Promise<T[]> => {
  try {
    const res = await callApi<T[]>("get", controller, action, payload);
    // some controllers return the rows in Data, others in Records
    return res?.Result === "1" ? res.Data ?? res.Records ?? [] : [];
  } catch (error) {
    console.error(`${action} error:`, error);
    return [];
  }
};

// INSERT -> POST, UPDATE -> PUT, DELETE -> DELETE
export const callWrite = async (
  method: WriteMethod,
  controller: string,
  action: string,
  payload: object
): Promise<ActWriteOutcome> => {
  try {
    const res = await callApi<{ NewId: number }>(method, controller, action, payload);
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
    } catch {
      /* keep default */
    }
    return { ok: false, message, newId: 0 };
  }
};