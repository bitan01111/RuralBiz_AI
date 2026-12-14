import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import { Lock, Mail } from "lucide-react";
import { BrandLogo } from "@/assets/logo/BrandLogo";
import { Button } from "@/components/common/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/common/Card";
import { StatusBadge } from "@/components/common/StatusBadge";
import { type SupportedLanguage, useAppState } from "@/context/AppStateContext";
import { useToast } from "@/context/ToastContext";
import { ApiError } from "@/lib/api";
import { authApi } from "@/services/authService";

export function Login() {
  const { loginDemo, loginWithTokens } = useAppState();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = React.useState("kavita.devi@ruralbiz-demo.in");
  const [password, setPassword] = React.useState("");
  const [rememberMe, setRememberMe] = React.useState(true);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.trim().length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await authApi.login({ email: email.trim(), password });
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
        title: "Signed in via API",
        description: rememberMe ? "Authenticated session active." : "Welcome to RuralBiz AI.",
        tone: "success",
      });
      navigate(res.user.onboarding_completed ? "/dashboard" : "/onboarding");
    } catch (err) {
      if (err instanceof ApiError && err.status < 500) {
        setError(err.message);
        setLoading(false);
        return;
      }
      loginDemo(email.trim());
      showToast({
        title: "Signed in (Offline Demo Mode)",
        description: "Backend API unreachable; using local prototype session.",
        tone: "info",
      });
      navigate("/dashboard");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center bg-surface-app px-4 py-12 text-ink transition-colors">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <Link to="/" aria-label="RuralBiz AI Home">
            <BrandLogo showTagline />
          </Link>
          <StatusBadge tone="indigo">Sign In</StatusBadge>
        </div>

        <Card className="overflow-hidden">
          <div className="h-1 bg-gradient-to-r from-[#16A36A] via-[#38BDF8] to-[#6366F1]" />
          <CardHeader>
            <CardTitle className="text-xl">Sign in to RuralBiz AI</CardTitle>
            <CardDescription>
              Access your business ledger, schemes, and document verification workspace.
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

              <div className="space-y-1.5">
                <label htmlFor="login-email" className="text-xs font-medium text-ink">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-9 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-[#16A36A] focus:outline-none"
                    placeholder="entrepreneur@example.in"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="login-password" className="text-xs font-medium text-ink">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      showToast({
                        title: "Password Reset (Prototype)",
                        description: "Use any 6+ character demo password to explore the frontend.",
                        tone: "info",
                      })
                    }
                    className="text-xs font-medium text-[#16A36A] dark:text-[#35C982] hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
                  <input
                    id="login-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-9 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-[#16A36A] focus:outline-none"
                    placeholder="Enter at least 6 characters"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-ink-muted">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-line accent-[#16A36A]"
                />
                Remember me on this device
              </label>

              <Button type="submit" variant="primary" className="w-full" isLoading={loading}>
                Login to Dashboard
              </Button>
            </form>

            <div className="mt-5 border-t border-line pt-4 text-center text-xs text-ink-muted">
              New rural enterprise?{" "}
              <Link to="/register" className="font-semibold text-[#16A36A] dark:text-[#35C982] hover:underline">
                Create an account
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
