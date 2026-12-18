import { callList, callWrite } from "./AssignedTaskEntryApiServices";

const CONTROLLER = "TimeSheet";

// verify_status: N = not submitted (UI only), P = pending, V = verified, R = rejected

export interface ActTimesheetItem {
  activity_id: number | null; // null = not saved yet
  timesheet_id: string | null;
  project_id: number;
  project_name: string;
  module_id: number;
  module_name: string;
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
  project_id: number;
  module_id: number;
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

export const saveTimesheet = (payload: SaveTimesheetPayload) =>
  callWrite(CONTROLLER, "SaveTimesheet", payload);

export interface DeleteTimesheetPayload {
  inst_id: number;
  div_id: number;
  emp_id: string;
  activity_id: number;
}

export const deleteTimesheetRow = (payload: DeleteTimesheetPayload) =>
  callWrite(CONTROLLER, "DeleteTimesheetRow", payload);