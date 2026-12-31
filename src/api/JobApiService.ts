import { callList, callWrite, type ActWriteOutcome } from "../apimethod/apiClient";

const CONTROLLER = "Job";

// ================= TYPES =================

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

// Job.tsx expects a message on success and a thrown Error on failure
const unwrap = (outcome: ActWriteOutcome, fallback: string): string => {
  if (!outcome.ok) throw new Error(outcome.message || fallback);
  return outcome.message;
};

// ================= INSERT / UPDATE / DELETE =================

export const insertJob = async (reqBody: InsertJobRequest) =>
  unwrap(await callWrite("post", CONTROLLER, "InsertJob", reqBody), "Failed to insert job");

export const updateJob = async (reqBody: UpdateJobRequest) =>
  unwrap(await callWrite("put", CONTROLLER, "UpdateJob", reqBody), "Failed to update job");

export const deleteJob = async (reqBody: DeleteJobRequest) =>
  unwrap(await callWrite("delete", CONTROLLER, "DeleteJob", reqBody), "Failed to delete job");

// ================= LIST / GET =================

export const getJob = (reqBody: GetJobRequest) =>
  callList<JobResponse>(CONTROLLER, "GetJob", reqBody);

export const getJobByDomain = (reqBody: GetJobByDomainRequest) =>
  callList<JobResponse>(CONTROLLER, "GetJobByDomain", reqBody);