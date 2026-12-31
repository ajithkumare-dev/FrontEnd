import { callList, callWrite } from "../apimethod/apiClient";

const CONTROLLER = "Domain";

// domain_status : Y / N
// live_tag      : Y = live, N = deleted (soft delete)

export interface DomainItem {
  inst_id: number;
  div_id: number;
  domain_id: number;
  domain_name: string;
  domain_sname: string;
  domain_manager_id: string | null;
  start_date: string | null; // yyyy-MM-dd
  domain_status: string;
  remarks: string | null;
  live_tag: string;
  entry_date: string | null;
  user_id: string;
  updated_date: string | null;
  updated_user_id: string | null;
}

// ================= LIST / GET =================

export interface DomainListParams {
  inst_id: number;
  div_id: number;
  domain_status?: string;
  search?: string;
  include_inactive?: boolean;
}

export const fetchDomainList = (p: DomainListParams) =>
  callList<DomainItem>(CONTROLLER, "GetDomainList", p);

export const fetchDomain = async (inst_id: number, div_id: number, domain_id: number) => {
  const rows = await callList<DomainItem>(CONTROLLER, "GetDomain", { inst_id, div_id, domain_id });
  return rows[0] ?? null;
};

// ================= INSERT / UPDATE / DELETE =================

export interface SaveDomainPayload {
  inst_id: number;
  div_id: number;
  domain_id?: number; // update only
  domain_name: string;
  domain_sname: string;
  domain_manager_id: string;
  start_date: string | null; // yyyy-MM-dd
  domain_status: string;
  remarks: string;
  user_id: string;
}

export const insertDomain = (payload: SaveDomainPayload) =>
  callWrite("post", CONTROLLER, "InsertDomain", payload);

export const updateDomain = (payload: SaveDomainPayload) =>
  callWrite("put", CONTROLLER, "UpdateDomain", payload);

export interface DeleteDomainPayload {
  inst_id: number;
  div_id: number;
  domain_id: number;
  user_id: string;
}

export const deleteDomain = (payload: DeleteDomainPayload) =>
  callWrite("delete", CONTROLLER, "DeleteDomain", payload);