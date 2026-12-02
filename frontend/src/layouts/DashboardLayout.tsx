// frontend/src/layouts/DashboardLayout.tsx
import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Package, Tag, ShoppingCart, Truck, ClipboardList,
  Warehouse, History, Users, Wallet, BarChart3, Settings, LogOut,
  Menu, X, UserCircle, Receipt, FolderTree,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useSettings } from "../hooks/useSettings";

const API_URL = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:5000";

const navItems = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["ADMINISTRATOR", "SALESPERSON"] },
  { to: "/pos", label: "Point of Sale", icon: ShoppingCart, roles: ["ADMINISTRATOR", "SALESPERSON"] },
  { to: "/sales", label: "Sales History", icon: Receipt, roles: ["ADMINISTRATOR", "SALESPERSON"] },
  { to: "/products", label: "Products", icon: Package, roles: ["ADMINISTRATOR"] },
  { to: "/categories", label: "Categories", icon: Tag, roles: ["ADMINISTRATOR"] },
  { to: "/stock", label: "Stock Overview", icon: Warehouse, roles: ["ADMINISTRATOR"] },
  { to: "/stock/movements", label: "Stock Movements", icon: History, roles: ["ADMINISTRATOR"] },
  { to: "/suppliers", label: "Suppliers", icon: Truck, roles: ["ADMINISTRATOR"] },
  { to: "/purchases", label: "Purchases", icon: ClipboardList, roles: ["ADMINISTRATOR"] },
  { to: "/customers", label: "Customers", icon: Users, roles: ["ADMINISTRATOR", "SALESPERSON"] },
  { to: "/expenses", label: "Expenses", icon: Wallet, roles: ["ADMINISTRATOR"] },
  { to: "/expense-categories", label: "Expense Categories", icon: FolderTree, roles: ["ADMINISTRATOR"] },
  { to: "/reports", label: "Reports", icon: BarChart3, roles: ["ADMINISTRATOR"] },
  { to: "/settings", label: "Settings", icon: Settings, roles: ["ADMINISTRATOR"] },
] as const;

export function DashboardLayout() {
  const { user, logout } = useAuth();
  const { data: settings } = useSettings();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  const visibleItems = navItems.filter(
    (item) => user && (item.roles as readonly string[]).includes(user.role)
  );

  const shopName = settings?.shop_name || "R.U General Enterprise";
  const logoUrl = settings?.logo_url ? `${API_URL}${settings.logo_url}` : null;

  return (
    <div className="min-h-screen flex bg-gray-50">
      <aside
        className={`fixed inset-y-0 left-0 z-30 w-64 transform bg-brand-800 text-white transition-transform lg:translate-x-0 lg:static lg:inset-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="h-16 flex items-center justify-between px-4 border-b border-brand-700">
          <div className="flex items-center gap-2 min-w-0">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={shopName}
                className="h-9 w-9 rounded-lg object-contain bg-white p-0.5 shrink-0"
              />
            ) : (
              <div className="h-9 w-9 rounded-lg bg-brand-600 flex items-center justify-center shrink-0">
                <span className="text-sm font-bold">
                  {shopName.charAt(0).toUpperCase()}
                </span>
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-semibold leading-tight truncate">
                {shopName.length > 18 ? shopName.slice(0, 18) + "…" : shopName}
              </p>
              <p className="text-[10px] text-brand-200 truncate">Shop Manager</p>
            </div>
          </div>
          <button onClick={() => setOpen(false)} className="lg:hidden">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="mt-3 px-3 space-y-0.5 overflow-y-auto max-h-[calc(100vh-9rem)]">
          {visibleItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/stock"}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive
                    ? "bg-brand-600 text-white"
                    : "text-brand-100 hover:bg-brand-700"
                }`
              }
            >
              <item.icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="absolute bottom-0 left-0 right-0 p-3 border-t border-brand-700">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-brand-100 hover:bg-brand-700"
          >
            <LogOut className="h-4 w-4" /> Log out
          </button>
        </div>
      </aside>

      {open && (
        <div
          className="fixed inset-0 z-20 bg-black/30 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-4 lg:px-6">
          <button className="lg:hidden" onClick={() => setOpen(true)}>
            <Menu className="h-5 w-5 text-gray-700" />
          </button>
          <div className="flex-1" />
          <Link
            to="/profile"
            className="flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-gray-100"
          >
            {user?.avatar_url ? (
              <img
                src={`${API_URL}${user.avatar_url}`}
                alt="avatar"
                className="h-8 w-8 rounded-full object-cover"
              />
            ) : (
              <UserCircle className="h-8 w-8 text-brand-600" />
            )}
            <div className="hidden sm:block text-right">
              <p className="text-sm font-medium text-gray-800">
                {user?.full_name || user?.username}
              </p>
              <p className="text-xs text-gray-500">{user?.role}</p>
            </div>
          </Link>
        </header>

        <main className="flex-1 p-4 lg:p-6 overflow-x-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
}