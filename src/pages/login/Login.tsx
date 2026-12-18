import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  loginApiService,
  LoginVieEM,
  verifyOtp,
} from "../../api/loginApiServices";
import "./styles/Dashboard.css";
import "./styles/Login.css";
import "./styles/signup.css";
import {
  CustomSwal,
  isValidEmail,
  isValidMobile,
  showOtpPrompt,
} from "../../utils/customSwal";
import appConfig from "../../config/appConfig";
import BgVideo from "../../assets/BgVideo.mp4";
import { menuapiService } from "../../api/menuapiService";

const Login: React.FC = () => {
  const [UserName, setUserName] = useState("");
  const [Password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isEmailMobileChecked, setIsEmailMobileChecked] = useState(false);
  const navigate = useNavigate();

  const otpVerify = ["N", "E", "M", "W"].includes(appConfig.OtpVerify)
    ? appConfig.OtpVerify
    : "N";
  const otpLogin = ["M", "W"].includes(appConfig.OtpVerify)
    ? appConfig.OtpVerify
    : "M";

  const handleOTPLogin = async (receiver: string) => {
    try {
      if (!receiver.trim()) {
        setError("Enter email or mobile number");
        return;
      }
      const isMobile = /^\d+$/.test(receiver);
      const isEmail = /^[^\s@]+@[^\s@]+\.(com|in|edu)$/i.test(receiver);
      if (!isMobile && !isEmail) {
        setError("Enter valid mobile or valid email");
        return;
      }

      const payload = isMobile ? { mobile: receiver } : { email: receiver };
      const response = await LoginVieEM(payload, otpLogin);
      switch (response?.Result) {
        case "0":
          setError(response.Message);
          break;
        case "1":
          if (
            response.OtpResponse &&
            response.OtpResponse.length > 0 &&
            response.OtpResponse[0].status === "1"
          ) {
            const mobile = response?.Mobile || "";
            const email = response?.EmailId || "";
            const staff_id = response?.User || "";
            // Decide which masked value to show in OTP prompt
            let otpReceiver = "";
            if (isMobile && mobile) otpReceiver = mobile;
            else if (isEmail && email) otpReceiver = email;

            let attempts = 0;
            let verified = false;

            while (attempts < 3 && !verified) {
              const otp = await showOtpPrompt(otpReceiver);

              if (!otp) break; // user cancelled prompt

              const verifyRes = await verifyOtp(payload, otp, staff_id);

              if (verifyRes?.verified) {
                verified = true;
                await CustomSwal.fire(
                  "Success",
                  "OTP verified & login success",
                  "success",
                );
                const staff_id = sessionStorage
.getItem("StaffId") || "";
                if (!staff_id) return;

                const response = await menuapiService(
                  appConfig.WEBSITE_ID,
                  staff_id,
                );
                const menuData: any[] = response ? JSON.parse(response) : [];
            
                const findFirstMenuWithUrl = (menus: any[]): any => {
                  for (const menu of menus) {
                    // Check current menu
                    if (menu.Menu_Url && menu.Menu_Url !== "#") {
                      return menu?.Menu_Url;
                    }

                    // Check child menus
                    if (menu.List?.length > 0) {
                      const childMenu = findFirstMenuWithUrl(menu.List);
                      if (childMenu) return childMenu;
                    }
                  }

                  return null;
                };
                const firstMenu = findFirstMenuWithUrl(menuData);
                sessionStorage.setItem("selectedMenuName", firstMenu.Menu_Name);
                sessionStorage.setItem("activeMenu", firstMenu.Menu_Name);
                if (firstMenu) {
                  navigate("/notauthorized");
                  return;
                }
                 navigate(`/${firstMenu}`);  
                
               
                //navigate(`/${firstMenu}?card=1`);
              } else {
                attempts++;
                if (attempts < 3) {
                  await CustomSwal.fire(
                    "Invalid OTP",
                    `Attempt ${attempts}/3 - Please try again`,
                    "error",
                  );
                }
              }
            }

            if (!verified) {
              sessionStorage
.clear();
              await CustomSwal.fire(
                "Verification Required",
                "Please verify your account to continue login.",
                "warning",
              );
            }
          } else {
            await CustomSwal.fire(
              "Time Out",
              "Please try again after 5 minutes",
              "warning",
            );
          }

          break;
        case "2":
          CustomSwal.fire(
            "Account Locked",
            "Please contact the administrator to unlock your account.",
            "warning",
          );
          setError("Account is locked");
          break;
        default:
          setError("Invalid login credentials");
      }
    } catch (err: any) {
      console.error("Login failed:", err);
      setError("Please check the API.");
    }
  };
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setError("");

    if (!UserName.trim()) {
      setError(
        isEmailMobileChecked
          ? "Email or Mobile is required"
          : "Username is required",
      );
      return;
    }

    try {
      setLoading(true);

      if (isEmailMobileChecked) {
        const isOnlyNumber = /^\d+$/.test(UserName);

        if (isOnlyNumber && !isValidMobile(UserName)) {
          setError("Enter a valid 10-digit mobile number");
          return;
        } else if (!isOnlyNumber && !isValidEmail(UserName)) {
          setError("Enter a valid email address");
          return;
        }

        await handleOTPLogin(UserName);
      } else {
        if (!Password.trim()) {
          setError("Enter Password");
          return;
        }

        const response = await loginApiService(UserName, Password, otpVerify);
        sessionStorage
.setItem("InstId", response?.InstId);
        sessionStorage
.setItem("DivId", response?.DivId);
        sessionStorage
.setItem("StaffId", response?.UserId);
        sessionStorage
.setItem("UserName", response?.UserName ?? "");

        switch (response?.Result) {
          case "0":
            setError(response.Message);
            break;

          case "1":
            const mobile = response?.Mobile || "";
            const email = response?.EmailId || "";
            const staff_id = response?.User || "";

            if (otpVerify === "N") {
              const response = await menuapiService(
                 appConfig.WEBSITE_ID,  
               // appConfig.Home_WEBSITE_ID,                
                staff_id,
              );
              const menuData: any[] = response ? JSON.parse(response) : [];
      
              const findFirstMenuWithUrl = (menus: any[]): any => {
                for (const menu of menus) {
                  // Check current menu
                  if (menu.Menu_Url && menu.Menu_Url !== "#") {
                    console.log(menu);
                    return menu?.Menu_Url;
                  }

                  // Check child menus
                  if (menu.List?.length > 0) {
                    const childMenu = findFirstMenuWithUrl(menu.List);
                    if (childMenu) return childMenu;
                  }
                }

                return null;
              };
              const firstMenu = findFirstMenuWithUrl(menuData);
              sessionStorage.setItem("selectedMenuName", firstMenu.Menu_Name);
              sessionStorage.setItem("activeMenu", firstMenu.Menu_Name);
             
              if (!firstMenu) {
                navigate("/notauthorized");
                return;
              }
              navigate(`/${firstMenu}`);
              //navigate(`/${firstMenu}?card=2`);   //priya for project selection
              const params = new URLSearchParams(window.location.search);              
              const card = params.get("card") ?? "0"; 
               sessionStorage.setItem("card", card);
              return;
            }

            let payload: { mobile?: string; email?: string } = {};
            let receiver = "";

            if (otpVerify === "M") {
              payload = { mobile };
              receiver = mobile;
            } else if (otpVerify === "E") {
              payload = { email };
              receiver = email;
            } else if (otpVerify === "W") {
              payload = { mobile };
              receiver = mobile;
            }

            if (
              response.OtpResponse &&
              response.OtpResponse.length > 0 &&
              response.OtpResponse[0].status === "1"
            ) {
              let attempts = 0;
              let verified = false;

              while (attempts < 3 && !verified) {
                const otp = await showOtpPrompt(receiver);
                if (!otp) break;

                const verifyRes = await verifyOtp(payload, otp, staff_id);

                if (verifyRes?.verified) {
                  verified = true;
                  await CustomSwal.fire(
                    "Success",
                    "OTP verified & login success",
                    "success",
                  );
                  const response = await menuapiService(
                    appConfig.WEBSITE_ID,
                    staff_id,
                  );
                  const menuData: any[] = response ? JSON.parse(response) : [];
                  const findFirstMenuWithUrl = (menus: any[]): any => {
                    for (const menu of menus) {
                      // Check current menu
                      if (menu.Menu_Url && menu.Menu_Url !== "#") {
                        return menu?.Menu_Url;
                      }

                      // Check child menus
                      if (menu.List?.length > 0) {
                        const childMenu = findFirstMenuWithUrl(menu.List);
                        if (childMenu) return childMenu;
                      }
                    }

                    return null;
                  };
              
                  const firstMenu = findFirstMenuWithUrl(menuData);
                  sessionStorage
.setItem("selectedMenuName", firstMenu.Menu_Name);
                  sessionStorage
.setItem("activeMenu", firstMenu.Menu_Name);
                  if (firstMenu) {
                    navigate("/notauthorized");
                    return;
                  }
                  navigate(`/${firstMenu}`);
                } else {
                  attempts++;
                  if (attempts < 3) {
                    await CustomSwal.fire(
                      "Invalid OTP",
                      `Attempt ${attempts}/3 - Please try again`,
                      "error",
                    );
                  }
                }
              }

              if (!verified) {
                sessionStorage
.clear();
                await CustomSwal.fire(
                  "Verification Required",
                  "Please verify your account to continue login.",
                  "warning",
                );
              }
            } else {
              await CustomSwal.fire(
                "Time Out",
                "Please try again after 5 minutes",
                "warning",
              );
            }
            break;

          case "2":
            CustomSwal.fire(
              "Account Locked",
              "Please contact the administrator to unlock your account.",
              "warning",
            );
            setError("Account is locked");
            break;

          default:
            setError("Invalid login credentials");
        }
      }
    } catch (err: any) {
      console.error("Login failed:", err);
      setError("Please check the API.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="LogInfull-background">
      <video autoPlay muted loop playsInline className="bg-video">
        <source src={BgVideo} type="video/mp4" />
      </video>

      <div className="left-text">
        <h1>Activity Timesheet System</h1>
      </div>

      <div className="login-card">
        <div className="login-header-bar">
          <h4 className="login-title">PSG Institutions</h4>
        </div>

        <form onSubmit={handleLogin} noValidate className="loginForm">
          <div
            className={`input-group ${submitted && !UserName ? "invalid" : ""}`}
          >
            <i
              className={`fas ${isEmailMobileChecked ? "fa-envelope" : "fa-user"}`}
            ></i>
            <input
              type="text"
              placeholder={
                isEmailMobileChecked
                  ? "Enter registered Email or Mobile"
                  : "Login ID"
              }
              value={UserName}
              onChange={(e) => {
                const val = e.target.value;
                setUserName(val);
                setError("");
                if (submitted) setSubmitted(false);
              }}
              autoComplete="username"
              maxLength={/^\d+$/.test(UserName) ? 10 : undefined}
            />
          </div>

          {!isEmailMobileChecked && (
            <div
              className={`input-group ${submitted && !Password ? "invalid" : ""}`}
              style={{ position: "relative" }}
            >
              <i className="fas fa-lock"></i>
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Password"
                value={Password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError("");
                  if (submitted) setSubmitted(false);
                }}
                autoComplete="current-password"
                style={{ paddingRight: "2rem" }}
              />
              <i
                className={`fas ${showPassword ? "fa-eye-slash" : "fa-eye"} toggle-password`}
                onClick={() => setShowPassword(!showPassword)}
              ></i>
            </div>
          )}

          {error && <span className="text-danger1">{error}</span>}

          <div className="LoginType">
            {/* 🔹 Replace checkbox with link */}
            <span
              className="toggle-login-mode"
              onClick={() => {
                setIsEmailMobileChecked(!isEmailMobileChecked);
                setUserName("");
                setPassword("");
                setError("");
                setSubmitted(false);
              }}
              style={{
                cursor: "pointer",
                color: "#007bff",
                textDecoration: "underline",
              }}
            >
              {isEmailMobileChecked
                ? "Login with Login ID & Password"
                : "Login with Email / Mobile"}
            </span>
          </div>

          <button type="submit" className="login-btn" disabled={loading}>
            {loading ? (
              <>
                <i className="fas fa-spinner fa-spin"></i> Logging in...
              </>
            ) : (
              "Login"
            )}
          </button>

          {/* 🔹 Forgot password moved below button */}
          {!isEmailMobileChecked && (
            <div className="forgot-password">
              <Link to="/forgotpassword">Forgot Password?</Link>
            </div>
          )}

          <div className="signup-link">
            Don’t have an account? <Link to="/signup">Create new</Link>
          </div>
        </form>
        <footer className="login-footer">
          <p>&copy; 2025 Powered by PSG Software Technologies</p>
        </footer>
      </div>
    </div>
  );
};

export default Login;
