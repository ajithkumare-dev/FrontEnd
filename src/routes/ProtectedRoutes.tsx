import React from "react";
import { Navigate } from "react-router-dom";
import aesEncryptionService from "../utils/aesEncryptionService";
import appConfig from "../config/appConfig";
const isAuthenticated = () => {
  const encryptedData = sessionStorage
.getItem("UserDetails");
  if (!encryptedData) return false;

  const decrypted = aesEncryptionService.decryptData(encryptedData);
  return decrypted && decrypted.Result;
};

export const ProtectedRoutes = ({
  children,
}: {
  children: React.JSX.Element;
}) => {
  if (!isAuthenticated()) {
    window.location.href = appConfig.LoginUI;
    return null;
  }
  return isAuthenticated() ? children : <Navigate to="/" replace />;
};
