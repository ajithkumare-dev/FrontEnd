import axios from "axios";
import appConfig from "../config/appConfig";
import aesEncryptionService from "../utils/aesEncryptionService";
import {
  headers,
  buildTransactionRequestBody,
  type ApiResponse,
} from "./DomainApiService";

// ================= JOB SERVICES =================

export type InsertJobRequest = {
  INST_ID: number;
  DIV_ID: number;
  DOMAIN_ID: number;
  JOB_NAME: string;
  JOB_SNAME: string;
  LIVE_TAG?: string; // "Y" - Live, "N" - Inactive (defaults to "Y")
  USER_ID: string;
};

export type UpdateJobRequest = {
  INST_ID: number;
  DIV_ID: number;
  DOMAIN_ID: number;
  JOB_ID: number;
  JOB_NAME?: string; // omitted = leave unchanged
  JOB_SNAME: string;
  LIVE_TAG?: string; // omitted = leave unchanged
  UPDATED_USER_ID: string;
};

export type DeleteJobRequest = {
  INST_ID: number;
  DIV_ID: number;
  DOMAIN_ID: number;
  JOB_ID: number;
  UPDATED_USER_ID: string;
};

export type GetJobRequest = {
  INST_ID: number;
  DIV_ID?: number;
  DOMAIN_ID?: number;
  JOB_ID?: number;
  LIVE_TAG?: string;
};

export type GetJobByDomainRequest = {
  INST_ID: number;
  DIV_ID: number;
  DOMAIN_ID: number;
  LIVE_TAG?: string;
};

export interface JobResponse {
  INST_ID: number;
  DIV_ID: number;
  DOMAIN_ID: number;
  JOB_ID: number;
  JOB_NAME: string;
  JOB_SNAME: string;
  JOB_STATUS: string; // Y - Live, N - Inactive
  ENTRY_DATE: string;
  USER_ID: string;
  UPDATED_DATE?: string;
  UPDATED_USER_ID?: string;
  MACHINE_IP?: string;
}

// ================= HELPERS =================

const callApi = async <T>(
  endpoint: string,
  reqBody: object,
): Promise<ApiResponse<T>> => {
  const response = await axios.post(
    `${appConfig.ASM_API_BASE_URL}/Job/${endpoint}`,
    buildTransactionRequestBody(reqBody),
    { headers },
  );

  const decryptedObj = aesEncryptionService.decryptData(
    response.data.encryptedBody,
  ) as ApiResponse<T>;

  if (!decryptedObj) throw new Error("Empty response");
  return decryptedObj;
};

// Writes: "1" = success. "0" is a business failure (e.g. domain/job not
// found) and "-1" a server error - both are surfaced to the caller.
const assertSuccess = <T>(decrypted: ApiResponse<T>): string => {
  if (decrypted.Result !== "1") {
    throw new Error(decrypted.Message || "Request failed");
  }
  return decrypted.Message;
};

// ================= API METHODS =================

export const insertJob = async (reqBody: InsertJobRequest): Promise<string> => {
  try {
    return assertSuccess(await callApi<unknown>("InsertJob", reqBody));
  } catch (error: any) {
    console.error("insertJob error:", error);
    throw new Error(error.message || "Failed to insert job");
  }
};

export const updateJob = async (reqBody: UpdateJobRequest): Promise<string> => {
  try {
    return assertSuccess(await callApi<null>("UpdateJob", reqBody));
  } catch (error: any) {
    console.error("updateJob error:", error);
    throw new Error(error.message || "Failed to update job");
  }
};

export const deleteJob = async (reqBody: DeleteJobRequest): Promise<string> => {
  try {
    return assertSuccess(await callApi<null>("DeleteJob", reqBody));
  } catch (error: any) {
    console.error("deleteJob error:", error);
    throw new Error(error.message || "Failed to delete job");
  }
};

export const getJob = async (reqBody: GetJobRequest): Promise<JobResponse[]> => {
  try {
    const decrypted = await callApi<JobResponse[]>("GetJob", reqBody);
    if (decrypted.Result === "-1") throw new Error(decrypted.Message);
    return decrypted.Records ?? [];
  } catch (error: any) {
    console.error("getJob error:", error);
    return [];
  }
};

export const getJobByDomain = async (
  reqBody: GetJobByDomainRequest,
): Promise<JobResponse[]> => {
  try {
    const decrypted = await callApi<JobResponse[]>("GetJobByDomain", reqBody);
    if (decrypted.Result === "-1") throw new Error(decrypted.Message);
    // "0" = no jobs for this domain -> Records is null
    return decrypted.Records ?? [];
  } catch (error: any) {
    console.error("getJobByDomain error:", error);
    return [];
  }
};