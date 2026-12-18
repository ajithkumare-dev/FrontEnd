import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { menuapiService } from "../api/menuapiService";
import PsgLogo from "../assets/psg.png";
import appConfig from "../config/appConfig";

type MenuItem = {
  id: number;
  Menu_Name: string;
  Menu_Url: string;
  Menu_Icon: string;
  parentId: number;
  List: MenuItem[];
};

type OpenMenus = Record<number, number>;

const normalize = (url: string) => (url.startsWith("/") ? url : `/${url}`);

const Sidebar = () => {
  const location = useLocation();

  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [openMenus, setOpenMenus] = useState<OpenMenus>({});
  const [isExpanded, setIsExpanded] = useState(false);

  /* ---------------- FETCH MENU ---------------- */
  useEffect(() => {
    const fetchMenus = async () => {
      try {
        const staff_id = sessionStorage
.getItem("StaffId") || "";
        if (!staff_id) return;
        const response = await menuapiService(appConfig.WEBSITE_ID, staff_id);
        const menuData: MenuItem[] =
          typeof response === "string" ? JSON.parse(response) : response;
        setMenuItems(menuData ?? []);
      } catch (err) {
        console.error("Menu fetch failed:", err);
      }
    };
    fetchMenus();
  }, []);

  /* ---------------- HELPERS ---------------- */
  const isActiveRoute = (url: string) => normalize(url) === location.pathname;

  const hasActiveChild = (item: MenuItem): boolean => {
    if (!item.List?.length) return false;
    return item.List.some(
      (child) => isActiveRoute(child.Menu_Url) || hasActiveChild(child),
    );
  };

  const getActivePath = (
    items: MenuItem[],
    path: string,
    parents: number[] = [],
  ): number[] => {
    for (const item of items) {
      if (normalize(item.Menu_Url) === path) return [...parents, item.id];
      if (item.List?.length) {
        const result = getActivePath(item.List, path, [...parents, item.id]);
        if (result.length) return result;
      }
    }
    return [];
  };

  /* ---------------- AUTO EXPAND ---------------- */
  useEffect(() => {
    if (!menuItems.length) return;
    const activePath = getActivePath(menuItems, location.pathname);
    if (activePath.length) {
      const newOpen: OpenMenus = {};
      activePath.slice(0, -1).forEach((id, idx) => {
        newOpen[idx] = id;
      });
      setOpenMenus(newOpen);
    }
  }, [location.pathname, menuItems]);

  /* ---------------- TOGGLE ---------------- */
  const toggleMenu = (menuId: number, level: number) => {
    setOpenMenus((prev) => {
      const updated = { ...prev };
      if (updated[level] === menuId) delete updated[level];
      else updated[level] = menuId;
      return updated;
    });
  };

  /* ---------------- RENDER ---------------- */
  const renderMenuItems = (items: MenuItem[], level = 0) => {
    return items.map((item) => {
      const hasChildren = item.List?.length > 0;
      const isOpen = openMenus[level] === item.id;
      const isExternal = item.Menu_Url?.startsWith("http");
      const active = isActiveRoute(item.Menu_Url);
      const childActive = hasActiveChild(item);

      // KEY FIX:
      // - Collapsed → parent glows when any child is active (only visual cue available)
      // - Expanded  → parent never glows just because a child is active;
      //               only the child itself gets the highlight
      const isHighlighted = active || (childActive && !isExpanded);

      const activeClass =
        level === 0
          ? "bg-blue-100 text-blue-700 border-l-4 border-blue-600 font-medium"
          : "bg-blue-50 text-blue-600 border-l-2 border-blue-400 font-medium";

      const baseClass = "hover:bg-slate-100 text-gray-600";

      return (
        <div key={item.id} className="w-full">
          {/* -------- Parent / Dropdown -------- */}
          {hasChildren ? (
            <div
              title={!isExpanded ? item.Menu_Name : undefined}
              onClick={() => {
                sessionStorage
.setItem("activeMenu", item.Menu_Name);
                toggleMenu(item.id, level);
              }}
              className={`
                flex items-center justify-between
                h-10 px-3 rounded-lg cursor-pointer
                transition-all duration-150 select-none
                ${isHighlighted ? activeClass : baseClass}
              `}
            >
              <div className="flex items-center gap-3 min-w-0">
                <i
                  className={`${item.Menu_Icon} w-4 text-center shrink-0 text-[15px]
                    ${isHighlighted ? "text-blue-600" : "text-gray-500"}`}
                />
                {isExpanded && (
                  <span className="truncate text-sm">{item.Menu_Name}</span>
                )}
              </div>
              {isExpanded && (
                <ChevronDown
                  size={14}
                  className={`shrink-0 ml-1 transition-transform duration-200
                    ${isOpen ? "rotate-180" : ""}
                    ${isHighlighted ? "text-blue-500" : "text-gray-400"}`}
                />
              )}
            </div>
          ) : isExternal ? (
            /* -------- External Link -------- */
            <a
              href={item.Menu_Url}
              title={!isExpanded ? item.Menu_Name : undefined}
              target="_blank"
              rel="noopener noreferrer"
              className={`flex items-center h-10 px-3 gap-3 rounded-lg ${baseClass} transition-all duration-150`}
            >
              <i
                className={`${item.Menu_Icon} w-4 text-center shrink-0 text-[15px] text-gray-500`}
              />
              {isExpanded && (
                <span className="truncate text-sm">{item.Menu_Name}</span>
              )}
            </a>
          ) : (
            /* -------- Route Link -------- */
            <NavLink
              to={normalize(item.Menu_Url)}
              end
              title={!isExpanded ? item.Menu_Name : undefined}
              className={({ isActive }) => `
                flex items-center h-10 px-3 gap-3 rounded-lg
                transition-all duration-150
                ${isActive ? activeClass : baseClass}
              `}
            >
              <i
                className={`${item.Menu_Icon} w-4 text-center shrink-0 text-[15px]`}
              />
              {isExpanded && (
                <span className="truncate text-sm">{item.Menu_Name}</span>
              )}
            </NavLink>
          )}

          {/* -------- Children -------- */}
          {hasChildren && isOpen && isExpanded && (
            <div className="mt-0.5 mb-1 ml-4 border-l-2 border-blue-100 pl-1 space-y-0.5 overflow-hidden">
              {renderMenuItems(item.List, level + 1)}
            </div>
          )}
        </div>
      );
    });
  };

  /* ---------------- UI ---------------- */
  return (
    <aside
      onMouseEnter={() => setIsExpanded(true)}
      onMouseLeave={() => setIsExpanded(false)}
      className="
        fixed z-30 h-screen flex flex-col
        bg-white text-gray-700
        transition-all duration-300 ease-in-out
        hidden md:flex
        w-16 hover:w-66
        shadow-md border-r border-gray-100
        overflow-hidden
      "
    >
      {/* Header */}
      <div className="flex items-center h-16 px-3 gap-3 border-b border-gray-200">
        <img src={PsgLogo} alt="PSG" width="70px" />

        {isExpanded && (
          <span className="font-semibold text-sm text-gray-800 truncate">
            Institution
          </span>
        )}
      </div>

      <nav className="flex-1 mt-3 px-2 space-y-0.5 overflow-y-auto overflow-x-hidden">
        {renderMenuItems(menuItems)}
      </nav>
    </aside>
  );
};

export default Sidebar;
