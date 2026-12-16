import * as React from "react";
import { Moon, ShieldCheck, Sun } from "lucide-react";
import { Button } from "@/components/common/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/common/Card";
import { Modal } from "@/components/common/Modal";
import { PageHeader } from "@/components/common/PageHeader";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { type SupportedLanguage, useAppState } from "@/context/AppStateContext";
import { useTheme } from "@/context/ThemeContext";
import { useToast } from "@/context/ToastContext";
import { authApi } from "@/services/authService";

export function Settings() {
  const { settings, updateSettings, updateProfile, logout, accessToken } = useAppState();
  const { theme, setTheme } = useTheme();
  const { showToast } = useToast();
  const [confirmResetOpen, setConfirmResetOpen] = React.useState(false);

  const handleClearSession = () => {
    window.localStorage.removeItem("ruralbiz_ai_frontend_state_v2");
    logout();
    setConfirmResetOpen(false);
    showToast({
      title: "Browser session cleared",
      description: "Signed out cleanly. Sign back in anytime to reload your PostgreSQL workspace.",
      tone: "info",
    });
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[
            { label: "Dashboard", to: "/dashboard" },
            { label: "Settings" },
          ]}
          title="Application Settings"
          description="Configure theme appearance, language defaults, notifications, and security preferences."
        />

        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle>Theme &amp; Language Preferences</CardTitle>
              <CardDescription>Changes apply instantaneously across every route and chart</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-ink">Color Theme</p>
                  <p className="text-xs text-ink-muted">Switch immediately between Light and Dark theme</p>
                </div>
                <div className="inline-flex rounded-lg border border-line bg-surface-subtle p-1">
                  <button
                    type="button"
                    onClick={() => setTheme("light")}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium ${
                      theme === "light" ? "bg-surface text-ink shadow-card" : "text-ink-muted"
                    }`}
                  >
                    <Sun className="h-3.5 w-3.5 text-[#F4B942]" /> Light
                  </button>
                  <button
                    type="button"
                    onClick={() => setTheme("dark")}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium ${
                      theme === "dark" ? "bg-[#10243A] text-white shadow-card" : "text-ink-muted"
                    }`}
                  >
                    <Moon className="h-3.5 w-3.5 text-[#38BDF8]" /> Dark
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-line pt-3">
                <div>
                  <p className="font-medium text-ink">Interface Language</p>
                  <p className="text-xs text-ink-muted">Default language across voice and advisory views</p>
                </div>
                <select
                  value={settings.language}
                  onChange={async (e) => {
                    const lang = e.target.value as SupportedLanguage;
                    updateSettings({ language: lang });
                    updateProfile({ preferredLanguage: lang });
                    if (accessToken) {
                      try {
                        await authApi.updateMe(accessToken, { preferred_language: lang });
                      } catch {
                        // Surface cleanly via toast
                      }
                    }
                    showToast({ title: `Language set to ${lang}`, tone: "success" });
                  }}
                  className="h-9 rounded-lg border border-line bg-surface px-3 text-sm text-ink"
                >
                  {["English", "Hindi", "Bengali", "Assamese", "Odia"].map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-center justify-between border-t border-line pt-3">
                <div>
                  <p className="font-medium text-ink">Compact Enterprise Tables</p>
                  <p className="text-xs text-ink-muted">Use tighter padding on document and ledger tables</p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.compactTables}
                  onChange={(e) => updateSettings({ compactTables: e.target.checked })}
                  className="h-4 w-4 accent-[#16865B]"
                />
              </label>
            </CardContent>
          </Card>

          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle>Notification Preferences</CardTitle>
              <CardDescription>Stay informed on cash flow, scheme updates &amp; document renewals</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {[
                {
                  key: "emailAlerts" as const,
                  title: "Financial Summary Alerts",
                  desc: "Receive monthly cash-flow and margin reminders",
                },
                {
                  key: "schemeAlerts" as const,
                  title: "Government Scheme Updates",
                  desc: "Notify when matching Central or State schemes are indexed",
                },
                {
                  key: "expiryAlerts" as const,
                  title: "Document Expiry & Verification Alerts",
                  desc: "Track pending human verification and renewal windows",
                },
              ].map((item) => (
                <label key={item.key} className="flex items-center justify-between py-1.5">
                  <div>
                    <p className="font-medium text-ink">{item.title}</p>
                    <p className="text-xs text-ink-muted">{item.desc}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings[item.key]}
                    onChange={(e) => updateSettings({ [item.key]: e.target.checked })}
                    className="h-4 w-4 accent-[#16865B]"
                  />
                </label>
              ))}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#16865B]" />
              Security &amp; Privacy Controls
            </CardTitle>
            <CardDescription>
              Session mode: <span className="font-mono uppercase">PostgreSQL API</span> &bull; Manage
              analytics consent and local browser session cache
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between text-sm">
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={settings.analyticsConsent}
                onChange={async (e) => {
                  const granted = e.target.checked;
                  updateSettings({ analyticsConsent: granted });
                  if (accessToken) {
                    try {
                      await authApi.recordConsent(accessToken, {
                        consent_type: "analytics",
                        granted,
                      });
                    } catch {
                      // Non-blocking consent audit sync
                    }
                  }
                }}
                className="h-4 w-4 accent-[#16865B]"
              />
              <div>
                <p className="font-medium text-ink">Financial Analytics Consent</p>
                <p className="text-xs text-ink-muted">
                  Allow ledger metrics to compute risk and advisory estimates
                </p>
              </div>
            </label>

            <Button variant="danger" size="sm" onClick={() => setConfirmResetOpen(true)}>
              Clear Local Session
            </Button>
          </CardContent>
        </Card>
      </div>

      <Modal
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        title="Clear Local Session & Sign Out?"
        description="Clears your local JWT session cache in browser storage. PostgreSQL database records remain intact."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setConfirmResetOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" size="sm" onClick={handleClearSession}>
              Confirm Sign Out
            </Button>
          </>
        }
      >
        <p className="text-xs text-ink-muted">
          You can sign back in anytime to reload your saved PostgreSQL workspace.
        </p>
      </Modal>
    </DashboardLayout>
  );
}
