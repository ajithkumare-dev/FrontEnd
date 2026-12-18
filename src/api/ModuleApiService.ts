import axios from "axios";
import appConfig from "../config/appConfig";
import aesEncryptionService from "../utils/aesEncryptionService";
import {
  headers,
  buildTransactionRequestBody,
  type ApiResponse,
} from "./ProjectApiService";

// ================= PRJMODULE SERVICES =================

export type InsertPrjmoduleRequest = {
  INST_ID: number;
  DIV_ID: number;
  PROJECT_ID: number;
  MODULE_ID: number; // chosen from the module dropdown (ModuleApiService)
  MODULE_NAME: string;
  LIVE_TAG?: string; // "Y" - Live, "N" - Inactive (defaults to "Y")
  USER_ID: string;
  MODULE_SNAME: string;
};

export type UpdatePrjmoduleRequest = {
  INST_ID: number;
  DIV_ID: number;
  PROJECT_ID: number;
  MODULE_ID: number;
  MODULE_NAME?: string; // omitted = leave unchanged
  LIVE_TAG?: string; // omitted = leave unchanged
  UPDATED_USER_ID: string;
  MODULE_SNAME: string;
};

export type DeletePrjmoduleRequest = {
  INST_ID: number;
  DIV_ID: number;
  PROJECT_ID: number;
  MODULE_ID: number;
  UPDATED_USER_ID: string;
};

export type GetPrjmoduleRequest = {
  INST_ID: number;
  DIV_ID?: number;
  PROJECT_ID?: number;
  MODULE_ID?: number;
  LIVE_TAG?: string;
};

export type GetPrjmoduleByProjectRequest = {
  INST_ID: number;
  DIV_ID: number;
  PROJECT_ID: number;
  LIVE_TAG?: string;
};

export interface PrjmoduleResponse {
  INST_ID: number;
  DIV_ID: number;
  PROJECT_ID: number;
  MODULE_ID: number;
  MODULE_NAME: string;
  MODULE_STATUS: string; // Y - Live, N - Inactive
  ENTRY_DATE: string;
  USER_ID: string;
  UPDATED_DATE?: string;
  UPDATED_USER_ID?: string;
  MACHINE_IP?: string;
   MODULE_SNAME: string; 
}

// ================= HELPERS =================

const callApi = async <T>(
  endpoint: string,
  reqBody: object,
): Promise<ApiResponse<T>> => {
  const response = await axios.post(
    `${appConfig.ASM_API_BASE_URL}/Prjmodule/${endpoint}`,
    buildTransactionRequestBody(reqBody),
    { headers },
  );

  const decryptedObj = aesEncryptionService.decryptData(
    response.data.encryptedBody,
  ) as ApiResponse<T>;

  if (!decryptedObj) throw new Error("Empty response");
  return decryptedObj;
};

// Writes: "1" = success. "0" is a business failure (e.g. project/module not
// found) and "-1" a server error - both are surfaced to the caller.
const assertSuccess = <T>(decrypted: ApiResponse<T>): string => {
  if (decrypted.Result !== "1") {
    throw new Error(decrypted.Message || "Request failed");
  }
  return decrypted.Message;
};

// ================= API METHODS =================

export const insertPrjmodule = async (
  reqBody: InsertPrjmoduleRequest,
): Promise<string> => {
  try {
    return assertSuccess(await callApi<unknown>("InsertPrjmodule", reqBody));
  } catch (error: any) {
    console.error("insertPrjmodule error:", error);
    throw new Error(error.message || "Failed to insert project module");
  }
};

export const updatePrjmodule = async (
  reqBody: UpdatePrjmoduleRequest,
): Promise<string> => {
  try {
    return assertSuccess(await callApi<null>("UpdatePrjmodule", reqBody));
  } catch (error: any) {
    console.error("updatePrjmodule error:", error);
    throw new Error(error.message || "Failed to update project module");
  }
};

export const deletePrjmodule = async (
  reqBody: DeletePrjmoduleRequest,
): Promise<string> => {
  try {
    return assertSuccess(await callApi<null>("DeletePrjmodule", reqBody));
  } catch (error: any) {
    console.error("deletePrjmodule error:", error);
    throw new Error(error.message || "Failed to delete project module");
  }
};

export const getPrjmodule = async (
  reqBody: GetPrjmoduleRequest,
): Promise<PrjmoduleResponse[]> => {
  try {
    const decrypted = await callApi<PrjmoduleResponse[]>(
      "GetPrjmodule",
      reqBody,
    );
    if (decrypted.Result === "-1") throw new Error(decrypted.Message);
    return decrypted.Records ?? [];
  } catch (error: any) {
    console.error("getPrjmodule error:", error);
    return [];
  }
};

export const getPrjmoduleByProject = async (
  reqBody: GetPrjmoduleByProjectRequest,
): Promise<PrjmoduleResponse[]> => {
  try {
    const decrypted = await callApi<PrjmoduleResponse[]>(
      "GetPrjmoduleByProject",
      reqBody,
    );
    if (decrypted.Result === "-1") throw new Error(decrypted.Message);
    // "0" = no modules for this project -> Records is null
    return decrypted.Records ?? [];
  } catch (error: any) {
    console.error("getPrjmoduleByProject error:", error);
    return [];
  }
};
