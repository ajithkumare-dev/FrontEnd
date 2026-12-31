import { callList, callWrite } from "../apimethod/apiClient";

const CONTROLLER = "TimeSheet";

// verify_status: N = not submitted (UI only), P = pending, V = verified, R = rejected

export interface ActTimesheetItem {
  activity_id: number | null; // null = not saved yet
  timesheet_id: string | null;
  domain_id: number;
  domain_name: string;
  job_id: number;
  job_name: string;
  task_type_id: number;
  task_type_name: string;
  start_time: string; // HH:mm
  end_time: string; // HH:mm
  total_hours: number;
  activity_description: string;
  verify_status: string;
  manager_remarks: string;
}

export const fetchTimesheet = (inst_id: number, div_id: number, emp_id: string, activity_date: string) =>
  callList<ActTimesheetItem>(CONTROLLER, "GetTimesheet", { inst_id, div_id, emp_id, activity_date });

export interface SaveTimesheetRow {
  domain_id: number;
  job_id: number;
  activity_id: number | null;
  timesheet_id: string | null;
  task_type_id: number;
  start_time: string;
  end_time: string;
  activity_description: string;
}

export interface SaveTimesheetPayload {
  inst_id: number;
  div_id: number;
  emp_id: string;
  activity_date: string;
  user_id: string;
  rows: SaveTimesheetRow[];
}

// saves new and existing rows together, so it stays POST
export const saveTimesheet = (payload: SaveTimesheetPayload) =>
  callWrite("post", CONTROLLER, "SaveTimesheet", payload);

export interface DeleteTimesheetPayload {
  inst_id: number;
  div_id: number;
  emp_id: string;
  activity_id: number;
}

export const deleteTimesheetRow = (payload: DeleteTimesheetPayload) =>
  callWrite("delete", CONTROLLER, "DeleteTimesheetRow", payload);