import { useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import Sidebar, { MENU_ITEMS } from "../components/dashboard/Sidebar";
import Topbar from "../components/dashboard/Topbar";
import CreateMenu from "../components/dashboard/CreateMenu";
import CommandSearch from "../components/dashboard/CommandSearch";
import NotificationBell from "../components/dashboard/NotificationBell";
import useAuth from "../hooks/useAuth";
import { filtrarPorVer } from "../utils/accesos";

/**
 * Estructura del panel: menú lateral + barra superior + contenido.
 * Las pantallas hijas se renderizan en <Outlet />.
 */
export default function DashboardLayout() {
  const { user, logout } = useAuth();
  // Cada rol ve solo sus módulos (utils/accesos.js)
  const menu = filtrarPorVer(user?.rol, MENU_ITEMS);
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen bg-luwi-panel font-poppins print:bg-white">
      <div className="print:hidden">
        <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} onLogout={handleLogout} items={menu} />
      </div>

      <div className="lg:pl-64 print:pl-0">
        <div className="print:hidden">
          <Topbar
            onMenuClick={() => setMenuOpen(true)}
            left={
              <>
                <p className="truncate text-sm font-semibold text-luwi-profundo md:hidden">Panel de control</p>
                <div className="hidden w-full md:block">
                  <CommandSearch />
                </div>
              </>
            }
          >
            <NotificationBell />
            <CreateMenu />
          </Topbar>
        </div>
        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-8 sm:py-8 print:max-w-none print:p-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
