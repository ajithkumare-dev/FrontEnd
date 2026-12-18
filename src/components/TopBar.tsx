import { Home, LogOut, Menu } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import appConfig from "../config/appConfig";

type TopbarProps = {
  onMenuClick: () => void;
};

const Topbar = ({ onMenuClick }: TopbarProps) => {
  // const navigate = useNavigate();
  const location = useLocation();

  const [pageName, setPageName] = useState<string>("");

  const logout = () => {
    sessionStorage
.clear();
    sessionStorage.clear();
    window.location.href = `${appConfig.LoginUI}`;
  };

  const normalize = (url: string) => (url.startsWith("/") ? url : `/${url}`);

  // find active menu name based on URL
  const findMenuNameByUrl = (menus: any[], currentPath: string): string => {
    for (const menu of menus) {
      if (menu.Menu_Url && normalize(menu.Menu_Url) === currentPath) {
        return menu.Menu_Name;
      }

      if (menu.List && menu.List.length > 0) {
        const childResult = findMenuNameByUrl(menu.List, currentPath);
        if (childResult) return childResult;
      }
    }
    return "";
  };

  const updatePageName = () => {
    const storedMenu =  sessionStorage.getItem("MenuItems") || sessionStorage.getItem("menuData");

    // First try to detect from URL
    if (storedMenu) {
      const menuItems = JSON.parse(storedMenu);
      const name = findMenuNameByUrl(menuItems, location.pathname);
      
      if (name) {
        setPageName(name);

        // store it so it persists after refresh/login
        sessionStorage.setItem("activeMenu", name);
        return;
      }
    }

    // fallback = activeMenu
    const storedActive =sessionStorage.getItem("activeMenu");
    if (storedActive) {
      setPageName(storedActive);
    }
  };

  useEffect(() => {
    updatePageName();

    window.addEventListener("activeMenuChanged", updatePageName);
    window.addEventListener("storage", updatePageName);

    return () => {
      window.removeEventListener("activeMenuChanged", updatePageName);
      window.removeEventListener("storage", updatePageName);
    };
  }, [location.pathname]);

  return (
    <header className="h-16 bg-white flex items-center px-10 shadow-md ">
      <button onClick={onMenuClick} className="md:hidden mr-4">
        <Menu />
      </button>

      <div className="flex justify-between w-full">
        <h2 className="font-bold">{pageName}</h2>
        {/* <div className="font-bold text-[1.5rem] text-blue-500"  > {sessionStorage.getItem("subcard_name")}</div > */}
<div className=" pl-4 text-2xl font-bold tracking-wide text-slate-800">
  {sessionStorage.getItem("subcard_name")}
</div>


        <div className="flex gap-5">
          <h4 className="text-md font-semibold">
            {sessionStorage.getItem("UserName")}
          </h4>
          <div
            className="flex gap-1 cursor-pointer"
            onClick={() => (window.location.href = `${appConfig.LoginUI}`)}
          >
            <Home />
            {/* Home */}
          </div>
          <LogOut onClick={logout} className="cursor-pointer" />
        </div>
      </div>
    </header>
  );
};

export default Topbar;
