import axios from "axios";
import appConfig from "../config/appConfig";
import aesEncryptionService from "../utils/aesEncryptionService";

interface EncryptedApiResponse {
  encryptedBody: string;
}

interface DecryptedResponse {
  UserName?: string;
  Mobile?: string;
  Result?: string;
  [key: string]: any;
}
interface ForgotRequestResponse {
  result: string;
  message: string;
}

interface changepasswordResponse {
  status: string;
  message: string;
}

export interface InstitutionData {
  inst_id: string;
  comp_name_display: string;
}

export interface InstitutionApiResponse {
  status: number;
  data: InstitutionData[];
}
const headers = {
  "Content-Type": "application/json",
  "API-ClientID": appConfig.API_ClientID,
  "API-ClientSecret": appConfig.API_ClientSecret,
  Accept: "application/json",
};

export const buildRequestBodyNew = (payload: object) => ({
  application: "PSGLOGIN",
  date: new Date().toISOString().split("T")[0],
  encryptedBody: aesEncryptionService.encryptData(payload),
});

/**
 * Login API - sends username and password, returns decrypted response
 */
export const loginApiService = async (
  username: string,
  password: string,
  otpVerify: string,
): Promise<DecryptedResponse> => {
  try {
    const encryptedBody = aesEncryptionService.encryptData({
      UserName: username,
      Password: password,
      OtpVerify: otpVerify,
      websiteid: "10", //28 priya..
      PwdToken: "T",
      machineip: "",
    });

    const requestBody = {
      application: "PSGLOGIN",
      date: new Date().toISOString().split("T")[0],
      encryptedBody,
    };

    const response = await axios.post<EncryptedApiResponse>(
      `${appConfig.API_BASE_URL}/userlogin`,
      requestBody,
      { headers },
    );

    if (!response.data?.encryptedBody) {
      throw new Error("Invalid response format: missing encryptedBody");
    }

    const decryptedResponse = aesEncryptionService.decryptData(
      response.data.encryptedBody,
    );
    if (!decryptedResponse || !decryptedResponse.Result) {
      throw new Error("Invalid decrypted response structure");
    }
console.log('login response - ',decryptedResponse);
    // Cache response
    if (decryptedResponse.Result === "1") {
      sessionStorage.setItem("UserDetails", response.data.encryptedBody);
      sessionStorage.setItem("UserName", decryptedResponse.UserName);
      sessionStorage.setItem("Inst_id", decryptedResponse.InstId);
      sessionStorage.setItem("staff_inst_id", decryptedResponse.InstId);
      sessionStorage.setItem("staff_id", decryptedResponse.User);
      sessionStorage.setItem("UserDetails", response.data.encryptedBody);   
      sessionStorage.setItem("Entry_staff_id", decryptedResponse.staff_id); //priya
      sessionStorage.setItem("UserName", decryptedResponse.UserName);
      sessionStorage.setItem("staff_id", decryptedResponse.User);
      sessionStorage.setItem("Mobile", decryptedResponse.Mobile);
      sessionStorage.setItem("EmailId", decryptedResponse.EmailId);
      sessionStorage.setItem("CompName", decryptedResponse.CompName);
      sessionStorage.setItem("DOB", decryptedResponse.dob || "");
      sessionStorage.setItem("Department", decryptedResponse.user_dept || "");
      sessionStorage.setItem("Designation", decryptedResponse.user_desig || "");
      sessionStorage.setItem("EVerify", decryptedResponse.EVerify);
      sessionStorage.setItem("MVerify", decryptedResponse.MVerify);
      sessionStorage.setItem("CardUIData",JSON.stringify(decryptedResponse.CardUIData),
      );
      sessionStorage.setItem("staff_id", decryptedResponse.User);
      sessionStorage.setItem("role_id", decryptedResponse.UserRole);
    }

    return decryptedResponse;
  } catch (error: any) {
    console.error("Login API Error:", error.message);
    return error.message || "Login failed. Please check the API.";
  }
};
/**
 *
 * SLoginVieEM API - sends email or mobile to backend
 */
export const logOut = async (): Promise<{ success: boolean }> => {
  try {
    // const encryptedBody = aesEncryptionService.encryptData({
    //   staff_id: staffId
    // });

    // const requestBody = {
    //   application: 'PSGLOGIN',
    //   date: new Date().toISOString().split('T')[0],
    //   encryptedBody,
    // };

    // const response = await axios.post<EncryptedApiResponse>(
    //   `${appConfig.API_BASE_URL}/userlogout`,
    //   requestBody,
    //   { headers }
    // );
    sessionStorage
.removeItem("InstId");
    sessionStorage
.removeItem("DivId");
    sessionStorage
.removeItem("StaffId");
    sessionStorage
.removeItem("UserName");
    sessionStorage
.removeItem("MenuItems");
    sessionStorage
.clear();
    window.location.href = "/";
    return { success: true };
  } catch (error: any) {
    console.error("logOut API Error:", error.message);
    return error.message || "logOut failed. Please check the API.";
  }
};

/**
 * SLoginVieEM API - sends email or mobile to backend
 */
export const LoginVieEM = async (
  payload: { mobile?: string; email?: string },
  otplogin: string,
): Promise<DecryptedResponse> => {
  try {
    const encryptedBody = aesEncryptionService.encryptData({
      ...(payload.mobile && { mobile: payload.mobile }),
      ...(payload.email && { email: payload.email }),
      OtpVerify: otplogin,
      websiteid: "10",
      machineip: "",
    });

    const requestBody = {
      application: "PSGLOGIN",
      date: new Date().toISOString().split("T")[0],
      encryptedBody,
    };

    const response = await axios.post<EncryptedApiResponse>(
      `${appConfig.API_BASE_URL}/loginVieotp`,
      requestBody,
      { headers },
    );

    if (!response.data?.encryptedBody) {
      throw new Error("Missing encryptedBody in response");
    }

    const decrypted = aesEncryptionService.decryptData(
      response.data.encryptedBody,
    );
    if (decrypted.Result === "1") {
      sessionStorage
.setItem("UserDetails", response.data.encryptedBody);
      sessionStorage
.setItem("UserName", decrypted.UserName);
      sessionStorage
.setItem("staff_id", decrypted.User);
      sessionStorage
.setItem("Mobile", decrypted.Mobile);
      sessionStorage
.setItem("EmailId", decrypted.EmailId);
      sessionStorage
.setItem("CompName", decrypted.CompName);
      sessionStorage
.setItem("DOB", decrypted.dob || "");
      sessionStorage
.setItem("Department", decrypted.user_dept || "");
      sessionStorage
.setItem("Designation", decrypted.user_desig || "");
      sessionStorage
.setItem("EVerify", decrypted.EVerify);
      sessionStorage
.setItem("MVerify", decrypted.MVerify);
      sessionStorage
.setItem("CardUIData", JSON.stringify(decrypted.CardUIData));
    }
    return decrypted;
  } catch (error: any) {
    sessionStorage
.clear();
    console.error("LoginVieEM API Error:", error.message);
    return error.message || "LoginVieEM failed. Please check the API.";
  }
};

/**
 * Send OTP API - sends email or mobile to backend
 */
export const sendOtpLogin = async (payload: {
  mobile?: string;
  email?: string;
}): Promise<{ success: boolean }> => {
  try {
    const encryptedBody = aesEncryptionService.encryptData({
      email: payload.email || null,
      mobile: payload.mobile || null,
    });

    const requestBody = {
      application: "PSGLOGIN",
      date: new Date().toISOString().split("T")[0],
      encryptedBody,
    };

    const response = await axios.post<EncryptedApiResponse>(
      `${appConfig.API_BASE_URL}/otp/send`,
      requestBody,
      { headers },
    );

    if (!response.data?.encryptedBody) {
      throw new Error("Missing encryptedBody in response");
    }

    const decrypted = aesEncryptionService.decryptData(
      response.data.encryptedBody,
    );
    return {
      success: decrypted?.result === "1", // depending on your API response
    };
  } catch (error) {
    console.error("Send OTP Error:", error);
    return { success: false };
  }
};
/**
 * Verify OTP API - validates the OTP
 */
export const verifyOtp = async (
  payload: { mobile?: string; email?: string },
  otp: string,
  staff_id: string,
): Promise<{ verified: boolean }> => {
  try {
    const encryptedBody = aesEncryptionService.encryptData({
      ...(payload.mobile && { mobile: payload.mobile }),
      ...(payload.email && { email: payload.email }),
      userotp: otp,
      staff_id: staff_id,
      machineip: "",
    });

    const requestBody = {
      application: "PSGLOGIN",
      date: new Date().toISOString().split("T")[0],
      encryptedBody,
    };

    const response = await axios.post<EncryptedApiResponse>(
      `${appConfig.API_BASE_URL}/otp/verify`,
      requestBody,
      { headers },
    );

    const decrypted = aesEncryptionService.decryptData(
      response.data.encryptedBody,
    );
    return {
      verified: decrypted?.result === "1",
    };
  } catch (error: any) {
    console.error("verifyOtp API Error:", error.message);
    return error.message || "verifyOtp failed. Please check the API.";
  }
};

/**
 * forget request API -  backend
 */
export const forgetrequest = async (
  username: string,
  payload: { mobile?: string; email?: string },
): Promise<ForgotRequestResponse> => {
  try {
    const encryptedBody = aesEncryptionService.encryptData({
      login_id: username,
      ...(payload.mobile && { mobile: payload.mobile }),
      ...(payload.email && { email: payload.email }),
    });

    const requestBody = {
      application: "PSGLOGIN",
      date: new Date().toISOString().split("T")[0],
      encryptedBody,
    };

    const response = await axios.post<EncryptedApiResponse>(
      `${appConfig.API_BASE_URL}/resetrequest`,
      requestBody,
      { headers },
    );
    const decrypted = aesEncryptionService.decryptData(
      response.data.encryptedBody,
    ) as ForgotRequestResponse;
    return decrypted;
  } catch (error: any) {
    console.error("forgetrequest API Error:", error.message);
    return error.message || "forgetrequest failed. Please check the API.";
  }
};

export const PasswordRest = async (
  username: string,
  payload: { mobile?: string; email?: string },
  otp: string,
  password: string,
): Promise<ForgotRequestResponse> => {
  try {
    const encryptedBody = aesEncryptionService.encryptData({
      login_id: username,
      userotp: otp,
      password: password,
      ...(payload.mobile && { mobile: payload.mobile }),
      ...(payload.email && { email: payload.email }),
    });

    const requestBody = {
      application: "PSGLOGIN",
      date: new Date().toISOString().split("T")[0],
      encryptedBody,
    };

    const response = await axios.post<EncryptedApiResponse>(
      `${appConfig.API_BASE_URL}/resetpassword`,
      requestBody,
      { headers },
    );

    const decrypted = aesEncryptionService.decryptData(
      response.data.encryptedBody,
    ) as ForgotRequestResponse;
    return decrypted;
  } catch (error: any) {
    console.error("PasswordRest API Error:", error.message);
    return error.message || "PasswordRest failed. Please check the API.";
  }
};

/**
 *  Change password API
 * **/

export const changepassword = async (
  staff_id: string,
  current_pwd: string,
  new_pwd: string,
  cnew_pwd: string,
): Promise<changepasswordResponse> => {
  try {
    const encryptedBody = aesEncryptionService.encryptData({
      staff_id: staff_id,
      current_pwd: current_pwd,
      new_pwd: new_pwd,
      cnew_pwd: cnew_pwd,
      PwdToken: "P",
    });

    const requestBody = {
      application: "PSGLOGIN",
      date: new Date().toISOString().split("T")[0],
      encryptedBody,
    };

    const response = await axios.post<EncryptedApiResponse>(
      `${appConfig.API_BASE_URL}/changepassword`,
      requestBody,
      { headers },
    );

    if (!response.data?.encryptedBody) {
      throw new Error("Invalid response format: missing encryptedBody");
    }

    //const decrypted = aesEncryptionService.decryptData(response.data.encryptedBody) as changepasswordResponse;
    const decryptedStr = aesEncryptionService.decryptData(
      response.data.encryptedBody,
    );

    const decrypted =
      typeof decryptedStr === "string"
        ? JSON.parse(decryptedStr)
        : decryptedStr;

    return decrypted;
  } catch (error: any) {
    console.error("Change password Error:", error);
    throw new Error("Change password failed. Please try again.");
  }
};

export const getLoginHistory = async (
  staff_id: string,
  Inst_id: string,
): Promise<DecryptedResponse> => {
  try {
    const encryptedBody = aesEncryptionService.encryptData({
      staff_id: staff_id,
      InstId: Inst_id,
    });

    const requestBody = {
      application: "PSGLOGIN",
      date: new Date().toISOString().split("T")[0],
      encryptedBody,
    };

    const response = await axios.post<EncryptedApiResponse>(
      `${appConfig.API_BASE_URL}/GetUserLog`,
      requestBody,
      { headers },
    );

    if (!response.data?.encryptedBody) {
      throw new Error("Invalid response format: missing encryptedBody");
    }

    //const decrypted = aesEncryptionService.decryptData(response.data.encryptedBody) as changepasswordResponse;
    const decrypted = aesEncryptionService.decryptData(
      response.data.encryptedBody,
    );

    return decrypted;
  } catch (error: any) {
    console.error("Change password Error:", error);
    throw new Error("Change password failed. Please try again.");
  }
};

export const fetchInstitutionList = async (
  menuurl: string,
  isAllInst: number = 0,
): Promise<InstitutionApiResponse> => {
  try {
   
    const staff_id = sessionStorage.getItem("StaffId");
    if (!staff_id) {
      console.error("staff_id missing");
      return { status: 400, data: [] };
    }

    const payload = {
      staff_id,
      isAllInst,
      menu_url: menuurl,
      staff_inst_id:sessionStorage.getItem("staff_inst_id")
    };

    const response = await axios.post(
      `${appConfig.API_BASE_URL}/GetInstitution`, buildRequestBodyNew(payload),
      { headers },
    );

    const decrypted = aesEncryptionService.decryptData(
      response.data.encryptedBody,
    );

    // 🛡️ SAFETY CHECK
    if (typeof decrypted !== "string") {
      return { status: response.status, data: [] };
    }

    // ❗ backend sometimes returns plain text error
    if (!decrypted.trim().startsWith("{")) {
      console.error("Backend message:", decrypted);
      return {
        status: response.status,
        data: [],
        // optional: message: decrypted
      };
    }

    const parsed = JSON.parse(decrypted);
    return {
      status: response.status,
      data: parsed?.instData || [],
    };
  } catch (error) {
    console.error("fetchInstitutionList error:", error);
    return {
      status: 500,
      data: [],
    };
  }
};

export const fetchDivisionList = async (
  menuurl: string,
  inst_id: string,
  isAllInst: number = 0,
): Promise<any> => {
  try {
    const staff_id = sessionStorage.getItem("StaffId");

    if (!staff_id) {
      console.error("staff_id missing");
      return { status: 400, data: [] };
    }

    const payload = {
      staff_id,
      inst_id,
      menu_url: menuurl,
      isAllInst,
      staff_inst_id:sessionStorage.getItem("staff_inst_id")
    };

    const response = await axios.post(
      `${appConfig.API_BASE_URL}/getDivision`,
      buildRequestBodyNew(payload),
      { headers },
    );

    const decrypted = aesEncryptionService.decryptData(
      response.data.encryptedBody,
    );

    return {
      status: response.status,
      data: decrypted.divData || [],
    };
  } catch (error) {
    console.error("fetchDivisionList error:", error);
    return {
      status: 500,
      data: [],
    };
  }
};
