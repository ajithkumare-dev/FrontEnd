import { BrowserRouter, Route, Routes, useNavigate } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css"; 
import Login from "./pages/login/Login";
import Layout from "./components/Layout";
import aesEncryptionService from "./utils/aesEncryptionService";
import { useEffect, useRef } from "react";
import { menuapiService } from "./api/menuapiService";
import appConfig from "./config/appConfig";
import NotAuthorized from "./components/NotAuthorized";
import Home from "./pages/home/Home";
import { ProtectedRoutes } from "./routes/ProtectedRoutes";
import Project from "./pages/Project/Project";
import Tasks from "./pages/Task/Tasks";
import Module from "./pages/Module/Module";
import TaskAssignment from "./pages/TaskAssignment/TaskAssignment";
import SelfAssignment from "./pages/SelfAssignment/SelfAssignment";
import AssignedTaskEntry from "./pages/AssignedTask/AssignedTaskEntry";
import TimeSheet from "./pages/TimeSheet/TimeSheet";
import ApproverTimeSheet from "./pages/ApproverTimeSheet/ApproverTimesheet";
import TaskApprover from "./pages/ApproverTask/TaskApprover";
import DomainTaskMapping from "./pages/DomainTaskMapping/DomainTaskMapping";
import TaskDashboard from "./pages/TaskDashboard/TaskDashboard";
import AssignedTaskEntry_old from "./pages/AssignedTask/AssignedTaskEntry_old";

import Domain from "./pages/Domain/Domain";
import Job from "./pages/Job/Job";

/* ================= USER SESSION INIT ================= */
const initializeUserFromSession = (): boolean => {
  // const encryptedData = sessionStorage.getItem("UserDetails");
  //console.log(sessionStorage.getItem("UserDetails"));
  //console.log('User Details - ',sessionStorage.getItem("UserDetails"));
  const encryptedData = sessionStorage.getItem("UserDetails");



 const subcard_id = "2";
 const subcard_name = "Activity Timesheet System";

  //const subcard_id = sessionStorage.getItem("subcard_id");
  //const subcard_name = sessionStorage.getItem("subcard_id");

sessionStorage.setItem("subcard_id",subcard_id);
sessionStorage.setItem("subcard_name",subcard_name);


  if (!encryptedData) return false;
   
  sessionStorage.setItem("UserDetails", encryptedData);
  const decrypted = aesEncryptionService.decryptData(encryptedData);
  if (!decrypted || !decrypted.Result) return false;
  sessionStorage.setItem("UserName", decrypted.UserName);
  sessionStorage.setItem("StaffId", decrypted.User);
  sessionStorage.setItem("Mobile", decrypted.Mobile);
  sessionStorage.setItem("EmailId", decrypted.EmailId);
  sessionStorage.setItem("CompName", decrypted.CompName);
  sessionStorage.setItem("DOB", decrypted.DOB);
  sessionStorage.setItem("Department", decrypted.Department);
  sessionStorage.setItem("Designation", decrypted.Designation);
  sessionStorage.setItem("EVerify", decrypted.EVerify);
  sessionStorage.setItem("MVerify", decrypted.MVerify);
  sessionStorage.setItem("CardUIData",JSON.stringify(decrypted.CardUIData || []),); 

  return true;
};

/* ================= APP ROUTES ================= */
const AppRoutes: React.FC = () => {

  const navigate = useNavigate();
  const initializedRef = useRef(false);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    const restored = initializeUserFromSession();
    
    //if (!restored) return;
  
    if (restored) {
      const currentPath = window.location.pathname;
    if (currentPath !== "/" && currentPath !== "/ASM/") return;
      const loadMenuAndNavigate = async () => {
        try {
                
          const staff_id = sessionStorage.getItem("StaffId") || "";          
          const response = await menuapiService(appConfig.WEBSITE_ID, staff_id);                
        
          const menuData: any[] = response ? JSON.parse(response) : [];
          localStorage.setItem("MenuItems", JSON.stringify(menuData || []));
         
          const firstMenu = menuData?.[0]?.List?.[0];
              
          if (firstMenu?.Menu_Url) {
            sessionStorage.setItem("activeMenu", firstMenu.Menu_Name);
           // console.log(firstMenu.Menu_Name);
         
            navigate(`/${firstMenu.Menu_Url}`, { replace: true });

          } else {
            navigate("/notauthorized", { replace: true });
          }
        } catch (error) {
          console.error("Menu load failed:", error);
          navigate("/notauthorized", { replace: true });
        }
      };
      loadMenuAndNavigate();
    }
    
    //  console.log("Menu_Url",firstMenu.Menu_Url);


  }, [navigate]);

  return (
    <Routes>
      {/* <Route path="/" element={<MainPG />} /> */}
      <Route path="/" element={<Login />} />

      {/* Protected / layout routes */}
      <Route element={<Layout />}>

      <Route path="/Dashboard" element={
          <ProtectedRoutes>
            <TaskDashboard />
          </ProtectedRoutes> }
      />

      <Route path="/project" element={
          <ProtectedRoutes>
            <Project />
          </ProtectedRoutes> }
      />

      <Route path="/domain" element={
          <ProtectedRoutes>
            <Domain />
          </ProtectedRoutes> }
      />      
      
      <Route path="/jobs" element={
          <ProtectedRoutes>
            <Job />
          </ProtectedRoutes> }
      />   

      <Route path="/module" element={
          <ProtectedRoutes>
            <Module />
          </ProtectedRoutes> }
      />

      <Route path="/Tasks" element={
          <ProtectedRoutes>
            <Tasks />
          </ProtectedRoutes> }
      /> 
            
      <Route path="/TaskApprove" element={
          <ProtectedRoutes>
            <TaskApprover />
          </ProtectedRoutes> }
      /> 

      <Route path="/TaskAssignment" element={
          <ProtectedRoutes>
            <TaskAssignment/>
          </ProtectedRoutes> }
      />

      <Route path="/SelfAssignment" element={
          <ProtectedRoutes>
            <SelfAssignment/>
          </ProtectedRoutes> }
      />

      <Route path="/TaskAssignedEntry" element={
          <ProtectedRoutes>
            <AssignedTaskEntry/>
          </ProtectedRoutes> }
      />

      <Route path="/TaskAssignedEntry_old" element={
          <ProtectedRoutes>
            <AssignedTaskEntry_old/>
          </ProtectedRoutes> }
      />

      <Route path="/Timesheet" element={
          <ProtectedRoutes>
            <TimeSheet />
          </ProtectedRoutes> }
      />
      
      <Route path="/ApproverTimeSheet" element={
          <ProtectedRoutes>
            <ApproverTimeSheet />
          </ProtectedRoutes> }
      />

      <Route path="/DomainTaskMapping" element={
          <ProtectedRoutes>
            <DomainTaskMapping />
          </ProtectedRoutes> }
      />

      <Route path="notauthorized" element={<NotAuthorized />} />
      <Route path="/home" element={<Home />} />
    </Route>
    </Routes>
  );
};

/* ================= ROOT APP ================= */
const App: React.FC = () => {
  return (
    <BrowserRouter basename="ASM">
      <AppRoutes />
      <ToastContainer position="top-right" autoClose={4000} style={{ zIndex: 99999 }} />
    </BrowserRouter>
  );
};

export default App;
