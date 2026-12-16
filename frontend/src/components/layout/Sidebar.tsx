import { NavLink, useNavigate } from "react-router-dom";
import {
  Activity,
  BarChart3,
  BookOpenCheck,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  Layers,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Mic,
  Settings,
  ShieldAlert,
  User,
} from "lucide-react";
import { BrandLogo } from "@/assets/logo/BrandLogo";
import { useAppState } from "@/context/AppStateContext";
import { useToast } from "@/context/ToastContext";
import { cn } from "@/lib/utils";
import { authApi } from "@/services/authService";

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  onNavigateMobile?: () => void;
}

const NAV_GROUPS = [
  {
    label: "Overview",
    items: [
      { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { to: "/business-advisor", label: "Business Advisor", icon: Briefcase },
    ],
  },
  {
    label: "Finance & Risk",
    items: [
      { to: "/financial-insights", label: "Financial Insights", icon: BarChart3 },
      { to: "/digital-twin", label: "Digital Twin", icon: Layers },
      { to: "/risk-assessment", label: "Risk Assessment", icon: ShieldAlert },
    ],
  },
  {
    label: "Schemes & Compliance",
    items: [
      { to: "/government-schemes", label: "Government Schemes", icon: BookOpenCheck },
      { to: "/documents", label: "Document Verification", icon: FileCheck2 },
    ],
  },
  {
    label: "Assistants",
    items: [
      { to: "/ai-assistant", label: "AI Assistant", icon: MessageSquare },
      { to: "/voice-assistant", label: "Voice Assistant", icon: Mic },
    ],
  },
  {
    label: "Operations",
    items: [
      { to: "/system", label: "System Telemetry", icon: Activity },
      { to: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

export function Sidebar({ collapsed, onToggleCollapse, onNavigateMobile }: SidebarProps) {
  const { logout, accessToken, refreshToken, authMode, user } = useAppState();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const handleLogout = async () => {
    if (authMode === "api" && accessToken) {
      try {
        await authApi.logout(accessToken, refreshToken);
      } catch {
        // Proceed with local logout even if network fails
      }
    }
    logout();
    showToast({
      title: "Signed out",
      description: "Returned to RuralBiz AI home.",
      tone: "info",
    });
    onNavigateMobile?.();
    navigate("/");
  };

  return (
    <div className="flex h-full flex-col border-r border-line bg-surface transition-colors">
      <div className="flex h-16 items-center justify-between border-b border-line px-4">
        <NavLink to="/" onClick={onNavigateMobile} className="overflow-hidden">
          {collapsed ? (
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#10243A] text-xs font-bold text-white">
              RB
            </div>
          ) : (
            <BrandLogo />
          )}
        </NavLink>
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="hidden lg:inline-flex h-7 w-7 items-center justify-center rounded-md border border-line text-ink-muted hover:bg-surface-subtle hover:text-ink transition-colors"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      <nav className="flex-1 space-y-4 overflow-y-auto p-3" aria-label="Workspace Navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="space-y-1">
            {!collapsed && (
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                {group.label}
              </p>
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onNavigateMobile}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    cn(
                      "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all",
                      isActive
                        ? "bg-gradient-to-r from-[#16A36A]/15 to-[#38BDF8]/10 text-[#16A36A] dark:text-[#35C982]"
                        : "text-ink-muted hover:bg-surface-subtle hover:text-ink",
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-[#16A36A] dark:bg-[#35C982]" />
                      )}
                      <Icon className="h-4 w-4 shrink-0 transition-transform group-hover:scale-105" />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Profile & Logout Footer */}
      <div className="border-t border-line p-2.5 space-y-1">
        <NavLink
          to="/profile"
          onClick={onNavigateMobile}
          title={collapsed ? "Profile" : undefined}
          className={({ isActive }) =>
            cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              isActive
                ? "bg-[#16A36A]/15 text-[#16A36A] dark:text-[#35C982]"
                : "text-ink hover:bg-surface-subtle",
            )
          }
        >
          <User className="h-4 w-4 shrink-0" />
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold">{user.fullName}</p>
              <p className="truncate text-[10px] text-ink-muted">Profile</p>
            </div>
          )}
        </NavLink>

        <button
          type="button"
          onClick={() => void handleLogout()}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-ink-muted transition-colors hover:bg-[#EF4444]/10 hover:text-[#EF4444]"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </div>
  );
}
