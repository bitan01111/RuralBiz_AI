import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "@/App";
import { formatINR } from "@/utils/formatters";

describe("RuralBiz AI Enterprise Frontend Redesign", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    document.documentElement.classList.remove("dark");
    window.history.pushState({}, "", "/");
  });

  it("formats Indian Rupee values with Indian numbering", () => {
    expect(formatINR(25000)).toBe("₹25,000");
    expect(formatINR(150000)).toBe("₹1,50,000");
  });

  it("renders redesigned landing page with interactive showcase, digital twin, FAQ, and theme toggle", () => {
    render(<App />);

    expect(
      screen.getByRole("heading", {
        name: /Empowering Rural Businesses with/i,
      }),
    ).toBeInTheDocument();

    const heroImg = screen.getByAltText(/Indian woman rural micro-entrepreneur/i);
    expect(heroImg).toBeInTheDocument();

    const lazyImages = document.querySelectorAll('img[loading="lazy"]');
    expect(lazyImages.length).toBeGreaterThanOrEqual(4);

    // Interactive feature showcase tab switching
    fireEvent.click(screen.getByRole("button", { name: /Scheme Discovery/i }));
    expect(screen.getByText(/Government Scheme Directory with Official Citations/i)).toBeInTheDocument();

    // Theme toggle switches html.dark and persists
    fireEvent.click(screen.getAllByLabelText(/Switch to dark mode/i)[0]);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(window.localStorage.getItem("ruralbiz_ai_theme_v1")).toBe("dark");

    // Privacy modal
    fireEvent.click(screen.getByRole("button", { name: "Privacy Policy" }));
    expect(
      screen.getByText(/How RuralBiz AI protects entrepreneur documents and financial data/i),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Understood" }));
  });

  it("renders Dashboard with KPI cards, role switcher, and navigates to Financial Insights calculator", async () => {
    window.history.pushState({}, "", "/dashboard");
    render(<App />);

    expect(
      screen.getByText(/Welcome back! Let's grow your business with RuralBiz AI./i),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("₹1,45,000")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "Advisor" }));
    expect(screen.getByText(/Advisor Portfolio View/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("link", { name: /Financial Insights/i }));
    expect(screen.getByText(/Interactive Financial Calculator/i)).toBeInTheDocument();

    const revInput = screen.getByLabelText(/Monthly Revenue \(₹\)/i);
    fireEvent.change(revInput, { target: { value: "200000" } });
    expect(screen.getByText("₹97,500")).toBeInTheDocument();
  });

  it("supports Government Schemes search & RAG citation UI and Documents verification table", () => {
    window.history.pushState({}, "", "/government-schemes");
    render(<App />);

    expect(screen.getByText("Pradhan Mantri MUDRA Yojana (PMMY)")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Search government schemes/i), {
      target: { value: "Vishwakarma" },
    });
    expect(screen.getByText("PM Vishwakarma Scheme")).toBeInTheDocument();
    expect(screen.queryByText("Pradhan Mantri MUDRA Yojana (PMMY)")).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /Which schemes may be suitable for my business/i }),
    );
    expect(screen.getByText(/Reference Prototype Response/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("link", { name: /Document Verification/i }));
    expect(screen.getByText("Udyam_Registration_Certificate.pdf")).toBeInTheDocument();
    expect(screen.getByText(/Blockchain Verification Details/i)).toBeInTheDocument();
  });

  it("navigates to System Telemetry inside unified shell and renders live metadata", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/health/ready")) {
        return new Response(
          JSON.stringify({
            status: "ready",
            database: { healthy: true, detail: "postgresql" },
            redis: { healthy: true, detail: "connected" },
            timestamp_utc: "2026-12-14T12:00:00Z",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({
          app_name: "RuralBiz AI",
          version: "0.1.0",
          environment: "test",
          current_phase: 3,
          supported_languages: ["English (en)", "Hindi (hi)", "Bengali (bn)"],
          roles: ["Entrepreneur", "Advisor", "Document Verifier", "Super Admin"],
          modules: [{ phase: 3, name: "Advisory", status: "active" }],
          database_metadata: [
            {
              key: "platform_phase",
              value: "3",
              description: "Current phase",
              updated_at: "2026-12-14T12:00:00Z",
            },
          ],
          security_controls: { jwt_algorithm: "HS256" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });

    vi.stubGlobal("fetch", fetchMock);
    window.history.pushState({}, "", "/system");
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/API & DB Connected/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Persisted Database Metadata/i)).toBeInTheDocument();
    expect(screen.getByText("platform_phase")).toBeInTheDocument();
  });

  it("authenticates via Phase 2 /auth/login API and surfaces 401 validation errors", async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? "{}"));
      if (body.password === "wrongpass") {
        return new Response(
          JSON.stringify({
            error: { code: "INVALID_CREDENTIALS", message: "Invalid email or password" },
          }),
          { status: 401, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({
          access_token: "acc.jwt.token",
          refresh_token: "ref.jwt.token",
          token_type: "bearer",
          expires_in: 900,
          user: {
            id: "u-1",
            full_name: "Kavita Devi",
            email: body.email,
            phone: "9876543210",
            state: "Uttar Pradesh",
            district: "Barabanki",
            preferred_language: "Hindi",
            role: "Entrepreneur",
            is_active: true,
            onboarding_completed: true,
            created_at: "2026-12-14T12:00:00Z",
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });

    vi.stubGlobal("fetch", fetchMock);
    window.history.pushState({}, "", "/login");
    render(<App />);

    fireEvent.change(screen.getByLabelText(/Password/i), { target: { value: "wrongpass" } });
    fireEvent.click(screen.getByRole("button", { name: /Login to Dashboard/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/Invalid email or password/i);
    });

    fireEvent.change(screen.getByLabelText(/Password/i), { target: { value: "SecurePass123" } });
    fireEvent.click(screen.getByRole("button", { name: /Login to Dashboard/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/Welcome back! Let's grow your business with RuralBiz AI./i),
      ).toBeInTheDocument();
    });
  });

  it("renders Business Advisor equipment breakdown and Hyperlocal Opportunities tab", async () => {
    window.history.pushState({}, "", "/business-advisor");
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Equipment & Capex Estimate/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Monthly Operating Expenses/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Hyperlocal Opportunities/i }));
    await waitFor(() => {
      expect(screen.getAllByText(/Hyperlocal Fit Score/i).length).toBeGreaterThanOrEqual(1);
    });
    expect(screen.getByText(/Hybrid Rural Kirana & Agri-Input Depot/i)).toBeInTheDocument();
  });

  it("supports topbar user profile dropdown and Risk Assessment interactive scoring", () => {
    window.history.pushState({}, "", "/risk-assessment");
    render(<App />);

    expect(screen.getByText(/Business Risk Assessment/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Score/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /User profile menu/i }));
    expect(screen.getByText(/kavita\.devi@ruralbiz-demo\.in/i)).toBeInTheDocument();
  });
});
