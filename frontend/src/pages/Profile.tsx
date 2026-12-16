import * as React from "react";
import { Building2, Save, ShieldCheck, UserCircle2 } from "lucide-react";
import { Button } from "@/components/common/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/common/Card";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { type SupportedLanguage, useAppState } from "@/context/AppStateContext";
import { useToast } from "@/context/ToastContext";
import { authApi } from "@/services/authService";
import { formatINR } from "@/utils/formatters";

const INPUT_CLASS =
  "h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink focus:border-[#16865B] focus:outline-none";

export function Profile() {
  const { user, activeRole, accessToken, updateProfile, updateSettings } = useAppState();
  const { showToast } = useToast();
  const [saving, setSaving] = React.useState(false);

  const [form, setForm] = React.useState({
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    businessName: user.businessName,
    businessCategory: user.businessCategory,
    businessLocation: user.businessLocation,
    preferredLanguage: user.preferredLanguage,
  });

  React.useEffect(() => {
    setForm({
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      businessName: user.businessName,
      businessCategory: user.businessCategory,
      businessLocation: user.businessLocation,
      preferredLanguage: user.preferredLanguage,
    });
  }, [
    user.fullName,
    user.email,
    user.phone,
    user.businessName,
    user.businessCategory,
    user.businessLocation,
    user.preferredLanguage,
  ]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setSaving(true);
    try {
      await authApi.updateMe(accessToken, {
        full_name: form.fullName,
        phone: form.phone,
        preferred_language: form.preferredLanguage,
      });
      if (user.businessId) {
        await authApi.updateBusiness(accessToken, user.businessId, {
          name: form.businessName,
          category: form.businessCategory,
          location: form.businessLocation,
        });
      }
      updateProfile(form);
      updateSettings({ language: form.preferredLanguage });
      showToast({
        title: "Profile synced with PostgreSQL",
        description: "Personal and business updates saved to the live database.",
        tone: "success",
      });
    } catch {
      showToast({
        title: "Failed to save profile",
        description: "Please verify your connection to the backend API.",
        tone: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[
            { label: "Dashboard", to: "/dashboard" },
            { label: "Profile" },
          ]}
          title="Entrepreneur & Business Profile"
          description="Manage personal contact details, enterprise category, location, and preferred language."
          badge={
            <StatusBadge tone="success">
              PostgreSQL Synced
            </StatusBadge>
          }
        />

        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-4 h-fit overflow-hidden">
            <div className="h-1.5 bg-gradient-to-r from-[#16865B] via-[#38BDF8] to-[#6366F1]" />
            <CardContent className="pt-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#16865B]/12 text-[#16865B] dark:text-[#27AE75]">
                  <UserCircle2 className="h-7 w-7" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-ink">{user.fullName}</h2>
                  <p className="text-xs text-ink-muted">{user.email}</p>
                </div>
              </div>

              <div className="rounded-xl border border-line bg-surface-subtle p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-ink-muted flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5" /> Enterprise
                  </span>
                  <span className="font-semibold text-ink">{user.businessName}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-ink-muted">Workspace Role</span>
                  <StatusBadge tone="indigo">{activeRole}</StatusBadge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-ink-muted">Initial Capital</span>
                  <span className="font-mono font-semibold text-ink">
                    {formatINR(user.initialInvestment)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-ink-muted">Language</span>
                  <span className="font-medium text-ink">{user.preferredLanguage}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs text-ink-muted">
                <ShieldCheck className="h-4 w-4 text-[#16865B] dark:text-[#27AE75]" />
                <span>Protected by RBAC ownership &amp; consent audit controls</span>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-8">
            <CardHeader>
              <CardTitle>Personal &amp; Business Information</CardTitle>
              <CardDescription>Changes immediately reflect across your workspace header</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-ink">Full Name</label>
                  <input
                    type="text"
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-ink">Email</label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-ink">Phone</label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-ink">Preferred Language</label>
                  <select
                    value={form.preferredLanguage}
                    onChange={(e) =>
                      setForm({ ...form, preferredLanguage: e.target.value as SupportedLanguage })
                    }
                    className={INPUT_CLASS}
                  >
                    {["English", "Hindi", "Bengali", "Assamese", "Odia"].map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-medium text-ink">Business Name</label>
                  <input
                    type="text"
                    required
                    value={form.businessName}
                    onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-ink">Business Category</label>
                  <input
                    type="text"
                    value={form.businessCategory}
                    onChange={(e) => setForm({ ...form, businessCategory: e.target.value })}
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-ink">Location</label>
                  <input
                    type="text"
                    value={form.businessLocation}
                    onChange={(e) => setForm({ ...form, businessLocation: e.target.value })}
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="sm:col-span-2 pt-2">
                  <Button type="submit" variant="primary" isLoading={saving}>
                    <Save className="h-4 w-4" /> Save Profile Changes
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
