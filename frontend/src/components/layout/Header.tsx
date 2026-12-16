import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  Building2,
  ChevronDown,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  User,
  UserCircle2,
} from "lucide-react";
import { StatusBadge } from "@/components/common/StatusBadge";
import {
  type SupportedLanguage,
  useAppState,
} from "@/context/AppStateContext";
import { useTheme } from "@/context/ThemeContext";
import { authApi } from "@/services/authService";
import { operationsApi, type NotificationItem } from "@/services/operationsService";

interface HeaderProps {
  onOpenMobileMenu: () => void;
}

const LANGUAGES: SupportedLanguage[] = ["English", "Hindi", "Bengali", "Assamese", "Odia"];

const QUICK_ROUTES = [
  { label: "Dashboard Overview", to: "/dashboard" },
  { label: "Business Advisor & Plans", to: "/business-advisor" },
  { label: "Financial Insights & Calculator", to: "/financial-insights" },
  { label: "Business Digital Twin & Simulator", to: "/digital-twin" },
  { label: "Risk Assessment", to: "/risk-assessment" },
  { label: "Government Schemes", to: "/government-schemes" },
  { label: "Document Verification", to: "/documents" },
  { label: "AI Assistant", to: "/ai-assistant" },
  { label: "Voice Assistant", to: "/voice-assistant" },
  { label: "Profile", to: "/profile" },
  { label: "Settings", to: "/settings" },
  { label: "System Telemetry", to: "/system" },
];

export function Header({ onOpenMobileMenu }: HeaderProps) {
  const {
    user,
    settings,
    updateSettings,
    activeRole,
    globalSearch,
    setGlobalSearch,
    logout,
    accessToken,
    refreshToken,
    authMode,
  } = useAppState();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [notifOpen, setNotifOpen] = React.useState(false);
  const [profileOpen, setProfileOpen] = React.useState(false);
  const [searchFocused, setSearchFocused] = React.useState(false);
  const [apiNotifs, setApiNotifs] = React.useState<NotificationItem[] | null>(null);

  React.useEffect(() => {
    if (authMode !== "api" || !accessToken) return;
    let active = true;
    operationsApi
      .listNotifications(accessToken)
      .then((rows) => {
        if (active) setApiNotifs(rows);
      })
      .catch(() => {
        setApiNotifs([]);
      });
    return () => {
      active = false;
    };
  }, [authMode, accessToken]);

  const searchMatches = React.useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];
    return QUICK_ROUTES.filter((r) => r.label.toLowerCase().includes(q)).slice(0, 5);
  }, [globalSearch]);

  const handleLogout = async () => {
    if (authMode === "api" && accessToken) {
      try {
        await authApi.logout(accessToken, refreshToken);
      } catch {
        // ignore network failures on logout
      }
    }
    logout();
    setProfileOpen(false);
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-20 flex h-[70px] items-center justify-between gap-3 border-b border-line bg-surface/95 px-4 sm:px-6 lg:px-8 backdrop-blur-sm transition-colors">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation drawer"
          className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line text-ink hover:bg-surface-subtle"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2.5 min-w-0">
          <div className="hidden sm:flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#16865B]/15 to-[#38BDF8]/15 text-[#16865B] dark:text-[#27AE75]">
            <Building2 className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">
              {user.businessName || "RuralBiz AI Workspace"}
            </p>
            <p className="hidden sm:block truncate text-[11px] text-ink-muted">
              {user.businessLocation || [user.district, user.state].filter(Boolean).join(", ") || "Onboarding pending"} &bull; {activeRole} Account
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-2.5">
        {/* Global Search with Quick Route Jump */}
        <div className="relative hidden md:block">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-ink-muted" />
          <input
            type="search"
            value={globalSearch}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => window.setTimeout(() => setSearchFocused(false), 150)}
            onChange={(e) => setGlobalSearch(e.target.value)}
            placeholder="Jump to module, schemes..."
            aria-label="Search workspace"
            className="h-9 w-44 lg:w-64 rounded-lg border border-line bg-surface-subtle pl-8 pr-3 text-xs text-ink placeholder:text-ink-muted focus:border-[#16865B] focus:bg-surface focus:outline-none transition-all"
          />
          <AnimatePresence>
            {searchFocused && searchMatches.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.15 }}
                className="absolute left-0 right-0 mt-1.5 rounded-xl border border-line bg-surface p-1.5 shadow-elevated z-30"
              >
                {searchMatches.map((m) => (
                  <button
                    key={m.to}
                    type="button"
                    onMouseDown={() => {
                      setGlobalSearch("");
                      navigate(m.to);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs text-ink hover:bg-surface-subtle"
                  >
                    <span>{m.label}</span>
                    <span className="font-mono text-[10px] text-ink-muted">{m.to}</span>
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Verified Server Role Badge */}
        <StatusBadge tone="indigo" className="hidden sm:inline-flex">
          {activeRole}
        </StatusBadge>

        {/* Language Selector */}
        <select
          aria-label="Select interface language"
          value={settings.language}
          onChange={(e) => updateSettings({ language: e.target.value as SupportedLanguage })}
          className="h-9 rounded-lg border border-line bg-surface px-2 text-xs font-medium text-ink focus:border-[#16865B] focus:outline-none"
        >
          {LANGUAGES.map((lang) => (
            <option key={lang} value={lang}>
              {lang}
            </option>
          ))}
        </select>

        {/* Light / Dark Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-ink hover:bg-surface-subtle transition-colors"
        >
          {theme === "dark" ? (
            <Sun className="h-4 w-4 text-[#F4B942]" />
          ) : (
            <Moon className="h-4 w-4 text-ink-muted" />
          )}
        </button>

        {/* Notifications Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((prev) => !prev);
              setProfileOpen(false);
            }}
            aria-label="Notifications"
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-ink hover:bg-surface-subtle"
          >
            <Bell className="h-4 w-4" />
            <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[#27AE75]" />
          </button>
          <AnimatePresence>
            {notifOpen && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.98 }}
                transition={{ duration: 0.16 }}
                className="absolute right-0 mt-2 w-72 rounded-xl border border-line bg-surface p-3 shadow-elevated z-30"
              >
                <div className="flex items-center justify-between pb-2 border-b border-line">
                  <span className="text-xs font-semibold text-ink">Notifications</span>
                  <StatusBadge tone="success">
                    {`${(apiNotifs ?? []).filter((n) => !n.is_read).length} Unread`}
                  </StatusBadge>
                </div>
                <ul className="mt-2 space-y-2 text-xs max-h-60 overflow-y-auto">
                  {apiNotifs && apiNotifs.length > 0 ? (
                    apiNotifs.map((n) => (
                      <li
                        key={n.id}
                        className={`rounded-lg p-2.5 ${n.is_read ? "bg-surface-subtle/40 opacity-75" : "bg-surface-subtle"}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-medium text-ink">{n.title}</p>
                          {!n.is_read && accessToken && (
                            <button
                              type="button"
                              onClick={async () => {
                                const upd = await operationsApi.markNotificationRead(accessToken, n.id);
                                setApiNotifs((prev) =>
                                  (prev ?? []).map((x) => (x.id === upd.id ? upd : x)),
                                );
                              }}
                              className="text-[10px] text-[#16A36A] hover:underline shrink-0"
                            >
                              Mark read
                            </button>
                          )}
                        </div>
                        <p className="text-ink-muted">{n.message}</p>
                      </li>
                    ))
                  ) : (
                    <li className="rounded-lg bg-surface-subtle p-3 text-center text-ink-muted">
                      No notifications recorded in PostgreSQL yet.
                    </li>
                  )}
                </ul>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* User Avatar / Profile Dropdown Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((prev) => !prev);
              setNotifOpen(false);
            }}
            aria-label="User profile menu"
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-2.5 text-xs font-medium text-ink hover:bg-surface-subtle transition-colors"
          >
            <UserCircle2 className="h-4 w-4 text-[#16865B] dark:text-[#27AE75]" />
            <span className="hidden sm:inline max-w-[100px] truncate">{user.fullName}</span>
            <ChevronDown className="h-3 w-3 text-ink-muted hidden sm:inline" />
          </button>

          <AnimatePresence>
            {profileOpen && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.98 }}
                transition={{ duration: 0.16 }}
                className="absolute right-0 mt-2 w-52 rounded-xl border border-line bg-surface p-1.5 shadow-elevated z-30 text-xs"
              >
                <div className="px-3 py-2 border-b border-line mb-1">
                  <p className="font-semibold text-ink truncate">{user.fullName}</p>
                  <p className="text-[11px] text-ink-muted truncate">{user.email}</p>
                </div>
                <Link
                  to="/profile"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-ink hover:bg-surface-subtle"
                >
                  <User className="h-3.5 w-3.5" /> Profile
                </Link>
                <Link
                  to="/settings"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-ink hover:bg-surface-subtle"
                >
                  <Settings className="h-3.5 w-3.5" /> Settings
                </Link>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-[#EF4444] hover:bg-[#EF4444]/10"
                >
                  <LogOut className="h-3.5 w-3.5" /> Logout
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
