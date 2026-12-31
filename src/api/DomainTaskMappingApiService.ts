import { callApi, callWrite } from "./DomainApiService";
import { type StaffDetailsRow } from "./TransactionApiService";

const CONTROLLER = "DomainTaskMapping";

export interface MappingKey {
  INST_ID: number;
  DIV_ID: number;
  DOMAIN_ID?: number;
  JOB_ID?: number;
}

export interface MappingRow {
  DOMAIN_ID: number;
  DOMAIN_NAME: string;
  JOB_ID: number;
  JOB_NAME: string;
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