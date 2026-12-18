import { Outlet } from "react-router-dom";
import { useState } from "react";
import Sidebar from "./Sidebar";
import MobileSidebar from "./MobileSideBar";
import Topbar from "./TopBar";

const Layout = () => {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />

      <MobileSidebar open={mobileOpen} onClose={() => setMobileOpen(false)} />

      {/* MAIN AREA */}
      <div className="flex-1 md:ml-16 bg-gray-100 flex flex-col">
        <Topbar onMenuClick={() => setMobileOpen(true)} />

        {/* SCROLL ONLY THIS */}
        <main className="flex-1 px-4 py-2 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default Layout;
