import { callApi } from "../apimethod/apiClient";

// keeps existing imports from this file working
export { headers, buildTransactionRequestBody, type ApiResponse } from "../apimethod/apiClient";

// ================= STAFF DETAILS =================

export interface StaffDetailsRow {
  RowNumber: number;
  Staff_Id: string;
  Staff_Name: string;
  DESIG_NAME: string;
  EMP_STATUS: number;
  STATUS: string;
}

export const fetchStaffDetails = async (payload: {
  INST_ID: number;
  DIV_ID: number;
}): Promise<StaffDetailsRow[]> => {
  try {
    const res = await callApi<StaffDetailsRow[]>("get", "TaskAssignment", "GetStaffDetails", payload);

    if (!res) throw new Error("Empty response");
    if (res.Result === "-1") throw new Error(res.Message || "Server error");

    // extract only designation
    return (res.Records ?? []).map((item) => ({
      ...item,
      DESIG_NAME: item.DESIG_NAME?.match(/\((.*?)\)/)?.[1]?.trim() || "",
    }));
  } catch (error) {
    console.error("fetchStaffDetails error:", error);
    return [];
  }
};