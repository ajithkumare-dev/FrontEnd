import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { ChevronDown, X } from "lucide-react";
import { menuapiService } from "../api/menuapiService";
import appConfig from "../config/appConfig";
import PsgLogo from "../assets/psg.png";

type MenuItem = {
  id: number;
  Menu_Name: string;
  Menu_Url: string;
  Menu_Icon: string;
  parentId: number;
  List: MenuItem[];
};

type MobileSidebarProps = {
  open: boolean;
  onClose: () => void;
};

type OpenMenus = Record<number, number>;

const ACTIVE_MENU_KEY = "sidebar_active_menu";

const normalize = (url: string) =>
  !url || url === "#" ? "#" : url.startsWith("/") ? url : `/${url}`;

const MobileSidebar = ({ open, onClose }: MobileSidebarProps) => {
  const location = useLocation();

  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [openMenus, setOpenMenus] = useState<OpenMenus>({});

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

  /* ---------------- FETCH MENU ---------------- */
  useEffect(() => {
    const getValidStaffId = () => {
      const id1 = sessionStorage
.getItem("staff_id");
      const id2 = sessionStorage
.getItem("StaffId");
      const isValid = (v: string | null) =>
        v && v !== "undefined" && v !== "null" && v.trim() !== "";
      return isValid(id1) ? id1 : isValid(id2) ? id2 : "";
    };

    const fetchMenus = async () => {
      try {
        const staff_id = getValidStaffId();
        if (!staff_id) return;
        const response = await menuapiService(appConfig.WEBSITE_ID, staff_id);
        const menuData: MenuItem[] =
          typeof response === "string" ? JSON.parse(response) : response;
        setMenuItems(menuData ?? []);
        sessionStorage
.setItem("menuData", JSON.stringify(menuData));
      } catch (err) {
        console.error("Menu fetch failed:", err);
      }
    };

    fetchMenus();
  }, []);

  /* ---------------- AUTO EXPAND ACTIVE PATH ---------------- */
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

  /* ---------------- ACTIVE MENU BROADCAST ---------------- */
  const broadcastActive = (id: number, name: string) => {
    sessionStorage
.setItem(ACTIVE_MENU_KEY, id.toString());
    sessionStorage
.setItem("activeMenu", name);
    window.dispatchEvent(new Event("activeMenuChanged"));
  };

  /* ---------------- RENDER ---------------- */
  const renderMenuItems = (items: MenuItem[], level = 0) => {
    return items.map((item) => {
      const hasChildren = item.List?.length > 0;
      const isOpen = openMenus[level] === item.id;
      const isExternal = item.Menu_Url?.startsWith("http");
      const isParentOnly = !item.Menu_Url || item.Menu_Url === "#";

      const active = isActiveRoute(item.Menu_Url);
      const childActive = hasActiveChild(item);

      // Mobile is always fully expanded — children are always visible,
      // so parent must NEVER steal the highlight from the active child.
      // Only highlight the parent when it itself is the active route.
      const isHighlighted = active;

      // We still need childActive to style the chevron/icon subtly
      // so the user knows they're "inside" this section.
      const isInsideActive = childActive;

      const activeClass =
        level === 0
          ? "bg-blue-100 text-blue-700 border-l-4 border-blue-600 font-medium"
          : "bg-blue-50 text-blue-600 border-l-2 border-blue-400 font-medium";

      const baseClass = "hover:bg-slate-100 text-gray-600";

      return (
        <div key={item.id} className="w-full">
          {/* -------- Parent / Dropdown -------- */}
          {hasChildren || isParentOnly ? (
            <div
              onClick={() => toggleMenu(item.id, level)}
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
                    ${
                      isHighlighted
                        ? "text-blue-600"
                        : isInsideActive
                          ? "text-blue-400" // subtle tint — "you're inside here"
                          : "text-gray-500"
                    }`}
                />
                <span
                  className={`truncate text-sm ${isInsideActive && !isHighlighted ? "text-blue-500" : ""}`}
                >
                  {item.Menu_Name}
                </span>
              </div>

              <ChevronDown
                size={14}
                className={`shrink-0 ml-1 transition-transform duration-200
                  ${isOpen ? "rotate-180" : ""}
                  ${isHighlighted || isInsideActive ? "text-blue-400" : "text-gray-400"}`}
              />
            </div>
          ) : isExternal ? (
            /* -------- External Link -------- */
            <a
              href={item.Menu_Url}
              target="_blank"
              rel="noopener noreferrer"
              className={`flex items-center h-10 px-3 gap-3 rounded-lg ${baseClass} transition-all duration-150`}
            >
              <i
                className={`${item.Menu_Icon} w-4 text-center shrink-0 text-[15px] text-gray-500`}
              />
              <span className="truncate text-sm">{item.Menu_Name}</span>
            </a>
          ) : (
            /* -------- Route Link -------- */
            <NavLink
              to={normalize(item.Menu_Url)}
              end
              onClick={() => {
                broadcastActive(item.id, item.Menu_Name);
                onClose();
              }}
              className={({ isActive }) => `
                flex items-center h-10 px-3 gap-3 rounded-lg
                transition-all duration-150
                ${isActive ? activeClass : baseClass}
              `}
            >
              <i
                className={`${item.Menu_Icon} w-4 text-center shrink-0 text-[15px]`}
              />
              <span className="truncate text-sm">{item.Menu_Name}</span>
            </NavLink>
          )}

          {/* -------- Children -------- */}
          {hasChildren && isOpen && (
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
    <div
      className={`fixed inset-0 z-40 md:hidden transition-opacity duration-200
        ${open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"}`}
    >
      {/* Overlay */}
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />

      {/* Drawer */}
      <aside
        className={`
          relative w-72 h-full flex flex-col
          bg-white text-gray-700
          shadow-lg overflow-hidden
          transition-transform duration-300
          ${open ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        {/* Header */}
        <div className="flex items-center justify-between h-16 px-3 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={PsgLogo}
              alt="PSG"
              className="w-8 h-8 object-contain shrink-0"
            />
            <span className="font-semibold text-sm text-gray-800 truncate">
              Institution
            </span>
          </div>

          <button
            onClick={onClose}
            className="p-1 rounded-md hover:bg-slate-100 text-gray-500 shrink-0"
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* Menu */}
        <nav className="flex-1 mt-3 px-2 space-y-0.5 overflow-y-auto overflow-x-hidden">
          {menuItems.length > 0 ? (
            renderMenuItems(menuItems)
          ) : (
            <p className="text-gray-400 text-sm px-4 mt-3">Loading menu…</p>
          )}
        </nav>
      </aside>
    </div>
  );
};

export default MobileSidebar;
