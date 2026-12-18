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
  application: "ASM",
  date: new Date().toISOString().split("T")[0],
  encryptedBody: aesEncryptionService.encryptData(payload),
});

// ================= COMMON RESPONSE TYPE =================

export interface ApiResponse<T> {
  Result: string;   // "1" | "0" | "-1"
  Message: string;
  //Data: T;
  Records?: T;
}

const handleApiResponse = <T>(decrypted: ApiResponse<T>): T => {
  if (!decrypted) throw new Error("Empty response");

  if (decrypted.Result === "-1") {
    throw new Error(decrypted.Message || "Server error");
  }

  return decrypted.Records as T;
};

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
    const response = await axios.post(
      `${appConfig.ASM_API_BASE_URL}/TaskAssignment/GetStaffDetails`,
      buildTransactionRequestBody(payload),
      { headers }
    );

    const decrypted = aesEncryptionService.decryptData(
      response.data.encryptedBody
    ) as ApiResponse<StaffDetailsRow[]>;

       const data = handleApiResponse(decrypted) ?? [];
       console.log("Fetched Staff Details:", data); // Log the fetched data for debugging

    // extract only designation
    return data.map((item) => ({
      ...item,
      DESIG_NAME:
        item.DESIG_NAME?.match(/\((.*?)\)/)?.[1]?.trim() || "",
    }));
    
  } catch (error) {
    console.error("fetchStaffDetails error:", error);
    return [];
  }
};










  
  
    