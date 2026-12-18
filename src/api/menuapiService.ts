import axios from "axios";
import appConfig from "../config/appConfig";
import aesEncryptionService from "../utils/aesEncryptionService";

interface EncryptedApiResponse {
  encryptedBody: string;
}

Promise<string>;
const headers = {
  "Content-Type": "application/json",
  "API-ClientID": appConfig.API_ClientID,
  "API-ClientSecret": appConfig.API_ClientSecret,
  Accept: "application/json",
};

export const menuapiService = async (
  website_id: string,
  staff_id: string,
): Promise<string> => {
  try {
    const encryptedBody = aesEncryptionService.encryptData({
      website_id: website_id,
      staff_id: staff_id,
      module_id: "13",
      staff_inst_id:sessionStorage.getItem("staff_inst_id")
    });

    const requestBody = {
      application: "PSGLOGIN",
      date: new Date().toISOString().split("T")[0],
      encryptedBody,
    };

    const response = await axios.post<EncryptedApiResponse>(
      `${appConfig.API_BASE_URL}/menuDet`,
      requestBody,
      { headers },
    );

    if (!response.data?.encryptedBody) {
      throw new Error("Invalid response format: missing encryptedBody");
    }

    const decryptedResponse = aesEncryptionService.decryptData(
      response.data.encryptedBody,
    );
    if (!decryptedResponse) {
      throw new Error("Invalid decrypted response structure");
    }
    sessionStorage
.setItem("staff_id", decryptedResponse.SUserId);

    return decryptedResponse;
  } catch (error: any) {
    console.error("menu API Error:", error);
    throw new Error("menu not fetched. Please try again.");
  }
};
