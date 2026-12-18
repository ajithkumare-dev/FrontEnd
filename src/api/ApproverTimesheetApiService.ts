import axios from "axios";
import aesEncryptionService from "../utils/aesEncryptionService";
import appConfig from "../config/appConfig";

const headers = {
  "Content-Type": "application/json",
  "API-ClientID": appConfig.ASMAPI_ClientID,
  "API-ClientSecret": appConfig.ASM_API_ClientSecret,
  Accept: "application/json",
};

const buildTransactionRequestBody = (payload: object) => ({
  application: appConfig.ASM_APP_NAME,
  date: new Date().toISOString().split("T")[0],
  encryptedBody: aesEncryptionService.encryptData(payload),
});

interface ApiResponse<T> {
  Result: string; // "1" | "0" | "-1"
  Message: string;
  Data: T;
}

const CONTROLLER = "ApproverTimesheet";

// ================= TYPES (mirror the C# models) =================

export interface ApprTimesheetRow {
  emp_id: string;
  activity_date: string; // yyyy-MM-dd
  activity_id: number;
  project_id: number;
  project_name: string;
  module_id: number;
  module_name: string;
  activity_type_id: number;
  activity_type_name: string;
  start_time: string; // HH:mm
  end_time: string; // HH:mm
  total_hours: number;
  activity_description: string;
  source: string; // "Task" | "Manual"
  verify_status: string;
  verified_by: string;
  verified_date: string;
  manager_remarks: string;
}

export interface ApprTimesheetRequest {
  inst_id: number;
  div_id: number;
  approver_id: string;
  from_date: string; // yyyy-MM-dd
  to_date: string; // yyyy-MM-dd
  emp_id: string; // "" = all employees
}

// ================= SERVICE =================

// Throws an Error with a readable message, so the page can show it.
export const fetchApproverTimesheet = async (
  payload: ApprTimesheetRequest
): Promise<ApprTimesheetRow[]> => {
  let res: ApiResponse<ApprTimesheetRow[]>;
  try {
    const response = await axios.post(
      `${appConfig.ASM_API_BASE_URL}/${CONTROLLER}/GetApproverTimesheet`,
      buildTransactionRequestBody(payload),
      { headers }
    );
    res = aesEncryptionService.decryptData(response.data.encryptedBody) as ApiResponse<ApprTimesheetRow[]>;
  } catch (error: any) {
    console.error("GetApproverTimesheet error:", error);
    const body = error?.response?.data;
    let message = "Could not load the timesheet";
    try {
      if (body?.encryptedBody) {
        message = (aesEncryptionService.decryptData(body.encryptedBody) as any)?.Message || message;
      } else if (typeof body === "string" && body) {
        message = body;
      }
    } catch { /* keep default */ }
    throw new Error(message);
  }

  if (res?.Result !== "1") throw new Error(res?.Message || "Could not load the timesheet");
  return res.Data ?? [];
};
