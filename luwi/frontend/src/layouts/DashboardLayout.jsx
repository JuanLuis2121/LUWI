import { useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import Sidebar, { MENU_ITEMS } from "../components/dashboard/Sidebar";
import Topbar from "../components/dashboard/Topbar";
import CreateMenu from "../components/dashboard/CreateMenu";
import CommandSearch from "../components/dashboard/CommandSearch";
import NotificationBell from "../components/dashboard/NotificationBell";
import useAuth from "../hooks/useAuth";
import { filtrarPorVer } from "../utils/accesos";
import useTituloPagina from "../hooks/useTituloPagina";

/**
 * Estructura del panel: menú lateral + barra superior + contenido.
 * Las pantallas hijas se renderizan en <Outlet />.
 */
export default function DashboardLayout() {
  const { user, logout } = useAuth();
  // Cada rol ve solo sus módulos (utils/accesos.js)
  const menu = filtrarPorVer(user?.rol, MENU_ITEMS);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  // Nombre de la pestaña según el módulo abierto (el más específico que coincida)
  const actual = [...MENU_ITEMS]
    .sort((a, b) => b.to.length - a.to.length)
    .find((i) => (i.end ? pathname === i.to : pathname.startsWith(i.to)));
  useTituloPagina(actual?.label ?? "Panel");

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
                <p className="truncate text-sm font-semibold text-luwi-profundo md:hidden">{actual?.label ?? "LUWI"}</p>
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
