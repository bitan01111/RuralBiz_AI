import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import { BrandLogo } from "@/assets/logo/BrandLogo";
import { Button } from "@/components/common/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/common/Card";
import { StatusBadge } from "@/components/common/StatusBadge";
import { type SupportedLanguage, useAppState } from "@/context/AppStateContext";
import { useToast } from "@/context/ToastContext";
import { ApiError } from "@/lib/api";
import { authApi } from "@/services/authService";

const INDIAN_STATES = [
  "Uttar Pradesh",
  "Bihar",
  "West Bengal",
  "Assam",
  "Odisha",
  "Madhya Pradesh",
  "Maharashtra",
  "Rajasthan",
  "Tamil Nadu",
];

export function Register() {
  const { registerDemo, loginWithTokens } = useAppState();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = React.useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    state: "Uttar Pradesh",
    district: "",
  });
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim() || !form.district.trim()) {
      setError("Full name and district are required.");
      return;
    }
    if (form.phone.replace(/\D/g, "").length < 10) {
      setError("Please enter a valid 10-digit phone number.");
      return;
    }
    if (form.password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await authApi.register({
        full_name: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password,
        state: form.state,
        district: form.district.trim(),
      });
      loginWithTokens({
        accessToken: res.access_token,
        refreshToken: res.refresh_token,
        email: res.user.email,
        fullName: res.user.full_name,
        phone: res.user.phone,
        state: res.user.state,
        district: res.user.district,
        preferredLanguage: (res.user.preferred_language as SupportedLanguage) || "English",
        role: res.user.role,
      });
      showToast({
        title: "Account registered via API",
        description: "Continue with the 4-step business onboarding.",
        tone: "success",
      });
      navigate("/onboarding");
    } catch (err) {
      if (err instanceof ApiError && err.status < 500) {
        setError(err.message);
        setLoading(false);
        return;
      }
      registerDemo({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        state: form.state,
        district: form.district.trim(),
      });
      showToast({
        title: "Account created (Offline Demo Mode)",
        description: "Continue with the 4-step business onboarding.",
        tone: "info",
      });
      navigate("/onboarding");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center bg-surface-app px-4 py-10 text-ink transition-colors">
      <div className="mx-auto w-full max-w-lg space-y-6">
        <div className="flex items-center justify-between">
          <Link to="/" aria-label="RuralBiz AI Home">
            <BrandLogo showTagline />
          </Link>
          <StatusBadge tone="indigo">Step 0 &bull; Registration</StatusBadge>
        </div>

        <Card className="overflow-hidden">
          <div className="h-1 bg-gradient-to-r from-[#16A36A] via-[#38BDF8] to-[#8B5CF6]" />
          <CardHeader>
            <CardTitle className="text-xl">Create Entrepreneur Account</CardTitle>
            <CardDescription>
              Register your profile to personalize financial forecasts and government scheme matching.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-[#EF4444]/35 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#EF4444]"
                >
                  {error}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="reg-name" className="text-xs font-medium text-ink">
                    Full Name
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    placeholder="e.g., Ramesh Kumar"
                    className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-muted focus:border-[#16A36A] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="reg-email" className="text-xs font-medium text-ink">
                    Email
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="name@example.in"
                    className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-muted focus:border-[#16A36A] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="reg-phone" className="text-xs font-medium text-ink">
                    Phone Number
                  </label>
                  <input
                    id="reg-phone"
                    type="tel"
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="9876543210"
                    className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-muted focus:border-[#16A36A] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="reg-state" className="text-xs font-medium text-ink">
                    State
                  </label>
                  <select
                    id="reg-state"
                    value={form.state}
                    onChange={(e) => setForm({ ...form, state: e.target.value })}
                    className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink focus:border-[#16A36A] focus:outline-none"
                  >
                    {INDIAN_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="reg-district" className="text-xs font-medium text-ink">
                    District
                  </label>
                  <input
                    id="reg-district"
                    type="text"
                    required
                    value={form.district}
                    onChange={(e) => setForm({ ...form, district: e.target.value })}
                    placeholder="e.g., Barabanki"
                    className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-muted focus:border-[#16A36A] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="reg-pass" className="text-xs font-medium text-ink">
                    Password
                  </label>
                  <input
                    id="reg-pass"
                    type="password"
                    required
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Min 6 characters"
                    className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-muted focus:border-[#16A36A] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="reg-confirm" className="text-xs font-medium text-ink">
                    Confirm Password
                  </label>
                  <input
                    id="reg-confirm"
                    type="password"
                    required
                    value={form.confirmPassword}
                    onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                    placeholder="Repeat password"
                    className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-muted focus:border-[#16A36A] focus:outline-none"
                  />
                </div>
              </div>

              <Button type="submit" variant="primary" className="w-full" isLoading={loading}>
                Continue to Business Onboarding
              </Button>
            </form>

            <div className="mt-4 border-t border-line pt-4 text-center text-xs text-ink-muted">
              Already registered?{" "}
              <Link to="/login" className="font-semibold text-[#16A36A] dark:text-[#35C982] hover:underline">
                Sign in
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
