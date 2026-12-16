import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check } from "lucide-react";
import { BrandLogo } from "@/assets/logo/BrandLogo";
import { Button } from "@/components/common/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/common/Card";
import { type SupportedLanguage, useAppState } from "@/context/AppStateContext";
import { useToast } from "@/context/ToastContext";
import { ApiError } from "@/lib/api";
import { authApi } from "@/services/authService";

const STEP_LABELS = [
  "Personal Information",
  "Business Information",
  "Financial Information",
  "Business Goals",
];

const BUSINESS_GOALS = [
  "Increase revenue",
  "Expand business",
  "Apply for government schemes",
  "Improve financial management",
];

export function Onboarding() {
  const { user, accessToken, refreshWorkspace, updateProfile, updateSettings } = useAppState();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [step, setStep] = React.useState(0);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState("");

  const defaultLocation =
    user.businessLocation || [user.district, user.state].filter(Boolean).join(", ");

  const [form, setForm] = React.useState({
    fullName: user.fullName,
    phone: user.phone,
    location: defaultLocation,
    preferredLanguage: user.preferredLanguage,
    businessName: user.businessName,
    businessCategory: user.businessCategory || "Dairy & Livestock",
    businessType: user.businessType || "Sole Proprietorship",
    businessLocation: defaultLocation,
    yearsOfOperation: user.yearsOfOperation || "1-3 years",
    initialInvestment: String(user.initialInvestment || 50000),
    monthlyRevenue: String(user.monthlyRevenue || 25000),
    monthlyExpenses: String(user.monthlyExpenses || 15000),
    employees: String(user.employees || 1),
    goals: user.goals.length ? user.goals : ["Increase revenue", "Improve financial management"],
  });

  React.useEffect(() => {
    const loc = user.businessLocation || [user.district, user.state].filter(Boolean).join(", ");
    setForm((prev) => ({
      ...prev,
      fullName: prev.fullName || user.fullName,
      phone: prev.phone || user.phone,
      location: prev.location || loc,
      businessLocation: prev.businessLocation || loc,
      businessName: prev.businessName || user.businessName,
    }));
  }, [user.fullName, user.phone, user.district, user.state, user.businessLocation, user.businessName]);

  const toggleGoal = (goal: string) => {
    setForm((prev) => ({
      ...prev,
      goals: prev.goals.includes(goal)
        ? prev.goals.filter((g) => g !== goal)
        : [...prev.goals, goal],
    }));
  };

  const validateCurrentStep = (targetStep: number): string | null => {
    if (targetStep === 0) {
      if (form.fullName.trim().length < 2) return "Full name must be at least 2 characters.";
      if (form.location.trim().length < 2) return "Location (Village / District / State) must be at least 2 characters.";
    }
    if (targetStep === 1) {
      if (form.businessName.trim().length < 2) return "Business name must be at least 2 characters.";
      const bizLoc = (form.businessLocation || form.location).trim();
      if (bizLoc.length < 2) return "Business location must be at least 2 characters.";
    }
    if (targetStep === 2) {
      if ((Number(form.employees) || 0) < 1) return "Number of employees must be at least 1.";
      if ((Number(form.initialInvestment) || 0) < 0 || (Number(form.monthlyRevenue) || 0) < 0 || (Number(form.monthlyExpenses) || 0) < 0) {
        return "Financial amounts must be zero or positive.";
      }
    }
    return null;
  };

  const handleNextStep = () => {
    const validationErr = validateCurrentStep(step);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setError("");
    if (step === 0 && !form.businessLocation.trim() && form.location.trim()) {
      setForm((prev) => ({ ...prev, businessLocation: prev.location.trim() }));
    }
    setStep((s) => Math.min(STEP_LABELS.length - 1, s + 1));
  };

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) {
      navigate("/login");
      return;
    }
    for (let s = 0; s <= 2; s++) {
      const errMsg = validateCurrentStep(s);
      if (errMsg) {
        setError(errMsg);
        setStep(s);
        return;
      }
    }
    setError("");
    setSaving(true);
    try {
      const resolvedLocation = (form.businessLocation || form.location).trim();
      const res = await authApi.completeOnboarding(accessToken, {
        full_name: form.fullName.trim(),
        phone: form.phone.trim(),
        state: user.state.trim(),
        district: user.district.trim(),
        preferred_language: form.preferredLanguage,
        business_name: form.businessName.trim(),
        business_category: form.businessCategory.trim() || "Rural Retail & Agri Inputs",
        business_type: form.businessType.trim() || "Sole Proprietorship",
        business_location: resolvedLocation,
        years_of_operation: form.yearsOfOperation.trim() || "1-3 years",
        initial_investment: Math.max(0, Number(form.initialInvestment) || 0),
        monthly_revenue: Math.max(0, Number(form.monthlyRevenue) || 0),
        monthly_expenses: Math.max(0, Number(form.monthlyExpenses) || 0),
        employees: Math.max(1, Math.round(Number(form.employees) || 1)),
        goals: form.goals,
      });
      updateProfile({
        businessId: res.business.id,
        fullName: res.user.full_name,
        phone: res.user.phone,
        preferredLanguage: (res.user.preferred_language as SupportedLanguage) || form.preferredLanguage,
        businessName: res.business.name,
        businessCategory: res.business.category,
        businessType: res.business.business_type,
        businessLocation: res.business.location,
        yearsOfOperation: res.business.years_of_operation,
        initialInvestment: res.business.initial_investment,
        monthlyRevenue: res.business.monthly_revenue,
        monthlyExpenses: res.business.monthly_expenses,
        employees: res.business.employees,
        goals: res.business.goals,
      });
      updateSettings({ language: form.preferredLanguage });
      await refreshWorkspace(accessToken);
      showToast({
        title: "Business saved to PostgreSQL",
        description: `${res.business.name} is now active across your workspace.`,
        tone: "success",
      });
      navigate("/dashboard");
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Unable to reach FastAPI backend. Please verify the server is running.";
      setError(msg);
      showToast({
        title: "Could not save onboarding",
        description: msg,
        tone: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-app px-4 py-10 text-ink transition-colors">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <Link to="/">
            <BrandLogo showTagline />
          </Link>
          <span className="text-xs font-medium text-ink-muted">
            Step {step + 1} of {STEP_LABELS.length}
          </span>
        </div>

        {/* Progress Indicator */}
        <div className="grid grid-cols-4 gap-2">
          {STEP_LABELS.map((label, idx) => (
            <div key={label} className="space-y-1.5">
              <div
                className={`h-1.5 rounded-full transition-colors ${
                  idx <= step ? "bg-gradient-to-r from-[#16A36A] to-[#38BDF8]" : "bg-line"
                }`}
              />
              <p
                className={`text-[11px] font-medium truncate ${
                  idx === step ? "text-ink" : "text-ink-muted"
                }`}
              >
                {idx + 1}. {label}
              </p>
            </div>
          ))}
        </div>

        <Card className="overflow-hidden">
          <div className="h-1 bg-gradient-to-r from-[#16A36A] via-[#38BDF8] to-[#6366F1]" />
          <CardHeader>
            <CardTitle>{STEP_LABELS[step]}</CardTitle>
            <CardDescription>
              Saved directly to your RuralBiz AI PostgreSQL workspace.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleFinish} className="space-y-4">
              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-[#EF4444]/35 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#EF4444]"
                >
                  {error}
                </div>
              )}
              {step === 0 && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-ink">Name</label>
                    <input
                      type="text"
                      required
                      value={form.fullName}
                      onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                      className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-ink">Contact Number</label>
                    <input
                      type="tel"
                      required
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-ink">Location</label>
                    <input
                      type="text"
                      required
                      value={form.location}
                      onChange={(e) => setForm({ ...form, location: e.target.value })}
                      className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-ink">Preferred Language</label>
                    <select
                      value={form.preferredLanguage}
                      onChange={(e) =>
                        setForm({ ...form, preferredLanguage: e.target.value as SupportedLanguage })
                      }
                      className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink"
                    >
                      {["English", "Hindi", "Bengali", "Assamese", "Odia"].map((lang) => (
                        <option key={lang} value={lang}>
                          {lang}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {step === 1 && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5 sm:col-span-2">
                    <label className="text-xs font-medium text-ink">Business Name</label>
                    <input
                      type="text"
                      required
                      value={form.businessName}
                      onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                      className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-ink">Business Category</label>
                    <select
                      value={form.businessCategory}
                      onChange={(e) => setForm({ ...form, businessCategory: e.target.value })}
                      className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink"
                    >
                      <option>Rural Retail &amp; Agri Inputs</option>
                      <option>Dairy &amp; Livestock</option>
                      <option>Food Processing &amp; Packaging</option>
                      <option>Handicraft &amp; Artisan Trade</option>
                      <option>Agri Services &amp; Equipment</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-ink">Business Type</label>
                    <select
                      value={form.businessType}
                      onChange={(e) => setForm({ ...form, businessType: e.target.value })}
                      className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink"
                    >
                      <option>Sole Proprietorship</option>
                      <option>Self-Help Group (SHG)</option>
                      <option>Farmer Producer Organization (FPO)</option>
                      <option>Partnership</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-ink">Business Location</label>
                    <input
                      type="text"
                      value={form.businessLocation}
                      onChange={(e) => setForm({ ...form, businessLocation: e.target.value })}
                      className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-ink">Years of Operation</label>
                    <select
                      value={form.yearsOfOperation}
                      onChange={(e) => setForm({ ...form, yearsOfOperation: e.target.value })}
                      className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink"
                    >
                      <option value="< 1 year">New Venture (&lt; 1 year)</option>
                      <option value="1-3 years">1-3 years</option>
                      <option value="3-5 years">3-5 years</option>
                      <option value="5+ years">5+ years</option>
                    </select>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-ink">
                      Initial Investment (INR)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={form.initialInvestment}
                      onChange={(e) => setForm({ ...form, initialInvestment: e.target.value })}
                      className="h-9 w-full rounded-lg border border-line bg-surface px-3 font-mono text-sm text-ink"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-ink">
                      Monthly Revenue (INR)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={form.monthlyRevenue}
                      onChange={(e) => setForm({ ...form, monthlyRevenue: e.target.value })}
                      className="h-9 w-full rounded-lg border border-line bg-surface px-3 font-mono text-sm text-ink"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-ink">
                      Monthly Expenses (INR)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={form.monthlyExpenses}
                      onChange={(e) => setForm({ ...form, monthlyExpenses: e.target.value })}
                      className="h-9 w-full rounded-lg border border-line bg-surface px-3 font-mono text-sm text-ink"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-ink">Number of Employees</label>
                    <input
                      type="number"
                      min={1}
                      value={form.employees}
                      onChange={(e) => setForm({ ...form, employees: e.target.value })}
                      className="h-9 w-full rounded-lg border border-line bg-surface px-3 font-mono text-sm text-ink"
                    />
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-2.5">
                  <p className="text-xs text-ink-muted">
                    Select one or more primary objectives for your enterprise:
                  </p>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {BUSINESS_GOALS.map((goal) => {
                      const active = form.goals.includes(goal);
                      return (
                        <button
                          key={goal}
                          type="button"
                          onClick={() => toggleGoal(goal)}
                          className={`flex items-center justify-between rounded-lg border px-4 py-3 text-left text-sm font-medium transition-colors ${
                            active
                              ? "border-[#16A36A] bg-[#16A36A]/10 text-ink"
                              : "border-line bg-surface text-ink-muted hover:bg-surface-subtle"
                          }`}
                        >
                          <span>{goal}</span>
                          {active && <Check className="h-4 w-4 text-[#16A36A]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between border-t border-line pt-4">
                <Button
                  type="button"
                  variant="outline"
                  disabled={step === 0}
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                >
                  Previous
                </Button>

                {step < STEP_LABELS.length - 1 ? (
                  <Button
                    type="button"
                    variant="primary"
                    onClick={handleNextStep}
                  >
                    Next Step
                  </Button>
                ) : (
                  <Button type="submit" variant="primary" isLoading={saving}>
                    Complete Onboarding
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
