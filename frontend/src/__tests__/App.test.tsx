import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "@/App";
import { formatINR } from "@/utils/formatters";

function seedAuthenticatedSession() {
  window.localStorage.setItem(
    "ruralbiz_ai_frontend_state_v2",
    JSON.stringify({
      isAuthenticated: true,
      accessToken: "test.jwt.access",
      refreshToken: "test.jwt.refresh",
      activeRole: "Entrepreneur",
      user: {
        businessId: "biz-1",
        fullName: "Asha Devi",
        email: "asha@ruralbiz.in",
        phone: "9876543210",
        state: "Uttar Pradesh",
        district: "Barabanki",
        preferredLanguage: "English",
        businessName: "Asha Gramin Dairy",
        businessCategory: "Dairy & Livestock",
        businessType: "Sole Proprietorship",
        businessLocation: "Barabanki, Uttar Pradesh",
        yearsOfOperation: "2 years",
        initialInvestment: 200000,
        monthlyRevenue: 145000,
        monthlyExpenses: 102500,
        employees: 3,
        goals: ["Increase revenue"],
      },
      settings: {
        language: "English",
        emailAlerts: true,
        schemeAlerts: true,
        expiryAlerts: true,
        compactTables: false,
        analyticsConsent: true,
      },
      documents: [],
    }),
  );
}

function stubLiveApiFetch() {
  const docRecord = {
    id: "doc-pg-1",
    owner_id: "u-1",
    business_id: "biz-1",
    file_name: "Udyam_Live_Certificate.pdf",
    doc_type: "Business Registration Certificate",
    file_size_bytes: 20480,
    sha256_hash: "a".repeat(64),
    status: "Pending",
    ocr_status: "completed",
    expires_at: null,
    latest_tx_hash: "0x" + "b".repeat(64),
    network: "Hardhat Local EVM (31337)",
    contract_address: "0x5FbDB2315678afecb367f032d93F642f64180aa3",
    extracted_metadata: {
      predicted_doc_type: "Business Registration Certificate",
      classifier_confidence: 0.96,
      extracted_fields: { enterprise_name: "Asha Gramin Dairy" },
      missing_fields: [],
      expiry_alert: "none",
      pii_redacted: true,
    },
    created_at: "2026-12-15T10:00:00Z",
    verification_logs: [
      {
        id: "log-1",
        actor_role: "Entrepreneur",
        event: "Uploaded & anchored",
        status_after: "Pending",
        note: "",
        created_at: "2026-12-15T10:00:00Z",
      },
    ],
  };

  const transactions: unknown[] = [];

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = (init?.method ?? "GET").toUpperCase();

    if (url.endsWith("/health/ready")) {
      return jsonResponse({
        status: "ready",
        database: { healthy: true, detail: "postgresql" },
        redis: { healthy: true, detail: "connected" },
        timestamp_utc: "2026-12-15T12:00:00Z",
      });
    }
    if (url.endsWith("/meta/platform")) {
      return jsonResponse({
        app_name: "RuralBiz AI",
        version: "0.1.0",
        environment: "production",
        current_phase: 10,
        supported_languages: ["English (en)", "Hindi (hi)", "Bengali (bn)"],
        roles: ["Entrepreneur", "Advisor", "Document Verifier", "Super Admin"],
        modules: [{ phase: 10, name: "Hardening", status: "active" }],
        database_metadata: [
          {
            key: "platform_phase",
            value: "10",
            description: "Current phase",
            updated_at: "2026-12-15T12:00:00Z",
          },
        ],
        security_controls: { jwt_algorithm: "HS256" },
      });
    }
    if (url.endsWith("/auth/me")) {
      return jsonResponse({
        user: {
          id: "u-1",
          full_name: "Asha Devi",
          email: "asha@ruralbiz.in",
          phone: "9876543210",
          state: "Uttar Pradesh",
          district: "Barabanki",
          preferred_language: "English",
          role: "Entrepreneur",
          is_active: true,
          onboarding_completed: true,
          created_at: "2026-12-15T10:00:00Z",
        },
      });
    }
    if (url.endsWith("/businesses")) {
      return jsonResponse([
        {
          id: "biz-1",
          owner_id: "u-1",
          name: "Asha Gramin Dairy",
          category: "Dairy & Livestock",
          business_type: "Sole Proprietorship",
          location: "Barabanki, Uttar Pradesh",
          state: "Uttar Pradesh",
          district: "Barabanki",
          years_of_operation: "2 years",
          initial_investment: 200000,
          monthly_revenue: 145000,
          monthly_expenses: 102500,
          employees: 3,
          goals: ["Increase revenue"],
          is_primary: true,
        },
      ]);
    }
    if (url.endsWith("/operations/dashboard")) {
      return jsonResponse({
        role: "Entrepreneur",
        headline: "PostgreSQL Live Overview",
        metrics: { revenue: 145000 },
        recent_alerts: [],
        portfolio_items: [],
      });
    }
    if (url.endsWith("/operations/notifications")) {
      return jsonResponse([]);
    }
    if (url.includes("/finance/summary")) {
      return jsonResponse({
        business_id: "biz-1",
        total_income: 145000,
        total_expenses: 102500,
        net_cashflow: 42500,
        transaction_count: transactions.length,
        anomaly_count: transactions.filter((t) => (t as { is_anomaly: boolean }).is_anomaly).length,
        expense_by_category: [{ category: "Fodder", amount: 50000 }],
        monthly_records: [
          {
            id: "rec-1",
            period_month: "2026-12",
            total_revenue: 145000,
            total_expenses: 102500,
            net_profit: 42500,
            cash_balance: 85000,
          },
        ],
      });
    }
    if (url.includes("/finance/transactions") && method === "GET") {
      return jsonResponse(transactions);
    }
    if (url.endsWith("/finance/transactions") && method === "POST") {
      const body = JSON.parse(String(init?.body ?? "{}"));
      const created = {
        id: `tx-${transactions.length + 1}`,
        business_id: "biz-1",
        transaction_type: body.transaction_type,
        category: body.category,
        amount: body.amount,
        occurred_at: "2026-12-15T12:00:00Z",
        payment_mode: body.payment_mode,
        counterparty: body.counterparty,
        description: body.description,
        is_anomaly: body.amount >= 50000,
        anomaly_score: body.amount >= 50000 ? 0.91 : 0.12,
        anomaly_reason:
          body.amount >= 50000 ? "PostgreSQL IsolationForest spike flagged" : "Normal ledger flow",
      };
      transactions.unshift(created);
      return jsonResponse(created, 201);
    }
    if (url.endsWith("/ml/models")) {
      return jsonResponse([]);
    }
    if (url.endsWith("/ml/forecast")) {
      return jsonResponse({
        model_version: "xgboost-v1",
        horizon_months: 6,
        predicted_series: [
          {
            month_label: "Month +1",
            projected_revenue: 150000,
            projected_expenses: 104000,
            projected_profit: 46000,
            projected_cash_balance: 131000,
          },
        ],
        cash_shortage_alert: false,
        shortage_months: [],
        metrics: { mae: 1200 },
        is_synthetic_model: false,
      });
    }
    if (url.includes("/schemes/eligibility-check")) {
      return jsonResponse([
        {
          scheme_id: "s-1",
          slug: "mudra",
          name: "Pradhan Mantri MUDRA Yojana (PMMY)",
          issuing_authority: "Ministry of Finance",
          level: "Central Government",
          category: "Loan Schemes",
          match_score: 88,
          eligibility_status: "Eligible Match",
          matched_reasons: ["Micro enterprise turnover matches"],
          conditions_to_verify: ["KYC & Udyam"],
          benefits: "Up to ₹10 lakh",
          required_documents: ["PAN", "Udyam"],
          official_source_title: "MUDRA Official",
          official_url: "https://www.mudra.org.in/",
          last_verified_date: "2026-12-15",
          disclaimer: "Advisory only.",
        },
        {
          scheme_id: "s-2",
          slug: "standup",
          name: "Stand-Up India Scheme",
          issuing_authority: "Ministry of Finance",
          level: "Central Government",
          category: "Loan Schemes",
          match_score: 82,
          eligibility_status: "Eligible Match",
          matched_reasons: ["Woman entrepreneur preference"],
          conditions_to_verify: ["Greenfield enterprise"],
          benefits: "₹10 lakh to ₹1 crore",
          required_documents: ["Project Report"],
          official_source_title: "StandUpMitra",
          official_url: "https://www.standupmitra.in/",
          last_verified_date: "2026-12-15",
          disclaimer: "Advisory only.",
        },
      ]);
    }
    if (url.includes("/schemes/rag/query")) {
      return jsonResponse({
        blocked: false,
        blocked_rules: [],
        answer: "Based on PostgreSQL scheme records, PM MUDRA Shishu/Kishore supports dairy working capital.",
        citations: [
          {
            scheme_name: "Pradhan Mantri MUDRA Yojana (PMMY)",
            source_title: "MUDRA Official Portal",
            issuing_authority: "Ministry of Finance",
            official_url: "https://www.mudra.org.in/",
            eligibility_conditions: "Micro enterprise",
            benefits: "Collateral-free credit",
            required_documents: ["Udyam Registration"],
            last_verified_date: "2026-12-15",
            relevance_score: 0.92,
          },
        ],
        matched_schemes: [],
        grounding_notice: "Grounded in PostgreSQL verified chunks.",
        embedding_model: "all-MiniLM-L6-v2",
      });
    }
    if (url.includes("/schemes?")) {
      const qs = new URLSearchParams(url.split("?")[1] ?? "");
      const q = (qs.get("q") ?? "").toLowerCase();
      const all = [
        {
          id: "s-1",
          slug: "pmmy",
          name: "Pradhan Mantri MUDRA Yojana (PMMY)",
          issuing_authority: "Ministry of Finance",
          level: "Central Government",
          category: "Loan Schemes",
          sectors: ["Dairy", "Retail"],
          description: "Micro-unit credit support",
          benefits: "Up to ₹10 lakh",
          eligibility_summary: "Indian micro enterprise",
          required_documents: ["Udyam", "PAN"],
          application_steps: ["Apply via JanSamarth"],
          official_source_title: "MUDRA",
          official_url: "https://www.mudra.org.in/",
          last_verified_date: "2026-12-15",
          chunk_count: 2,
        },
        {
          id: "s-2",
          slug: "pm-vishwakarma",
          name: "PM Vishwakarma Scheme",
          issuing_authority: "Ministry of MSME",
          level: "Central Government",
          category: "Training Schemes",
          sectors: ["Artisans"],
          description: "Traditional artisan support",
          benefits: "Toolkit & collateral-free credit",
          eligibility_summary: "Registered artisan",
          required_documents: ["Aadhaar (masked)", "Bank Account"],
          application_steps: ["CSC Portal"],
          official_source_title: "PM Vishwakarma",
          official_url: "https://pmvishwakarma.gov.in/",
          last_verified_date: "2026-12-15",
          chunk_count: 2,
        },
      ];
      return jsonResponse(q ? all.filter((s) => s.name.toLowerCase().includes(q)) : all);
    }
    if (url.includes("/documents/alerts")) {
      return jsonResponse([]);
    }
    if (url.includes("/documents/") && url.includes("/check-integrity")) {
      const body = JSON.parse(String(init?.body ?? "{}"));
      const provided = String(body.sha256_hash ?? "");
      const matches = provided === docRecord.sha256_hash;
      return jsonResponse({
        document_id: docRecord.id,
        matches_registered_hash: matches,
        chain_integrity_valid: matches,
        registered_hash: docRecord.sha256_hash,
        provided_hash: provided,
        verification_status: docRecord.status,
        anchor_count: 1,
        message: matches
          ? "PostgreSQL & DocumentRegistry SHA-256 Verified"
          : "TAMPER ALERT: Hash mismatch against PostgreSQL record",
      });
    }
    if (url.endsWith("/documents")) {
      return jsonResponse([docRecord]);
    }
    if (url.endsWith("/assistant/conversations/conv-pg-1")) {
      return jsonResponse({
        conversation: {
          id: "conv-pg-1",
          user_id: "u-1",
          business_id: "biz-1",
          title: "Profit Advisory",
          language: "Hindi",
          channel: "chat",
          message_count: 2,
          created_at: "2026-12-15T12:00:00Z",
          updated_at: "2026-12-15T12:00:01Z",
        },
        messages: [
          {
            id: "m-1",
            conversation_id: "conv-pg-1",
            role: "user",
            content: "मेरे व्यवसाय का लाभ बताएं",
            language: "Hindi",
            intent: "profit_analysis",
            tools_used: [],
            citations: [],
            blocked_by_guardrail: false,
            created_at: "2026-12-15T12:00:00Z",
          },
          {
            id: "m-2",
            conversation_id: "conv-pg-1",
            role: "assistant",
            content: "PostgreSQL लाइव सलाह: आपकी मासिक आय ₹1,45,000 और शुद्ध लाभ ₹42,500 है।",
            language: "Hindi",
            intent: "profit_analysis",
            tools_used: ["finance_summary"],
            citations: [],
            blocked_by_guardrail: false,
            created_at: "2026-12-15T12:00:01Z",
          },
        ],
      });
    }
    if (url.endsWith("/assistant/conversations")) {
      return jsonResponse([]);
    }
    if (url.endsWith("/assistant/chat")) {
      return jsonResponse({
        conversation_id: "conv-pg-1",
        language: "Hindi",
        intent: "profit_analysis",
        blocked: false,
        tools_used: ["finance_summary"],
        user_message: {
          id: "m-1",
          conversation_id: "conv-pg-1",
          role: "user",
          content: "मेरे व्यवसाय का लाभ बताएं",
          language: "Hindi",
          intent: "profit_analysis",
          tools_used: [],
          citations: [],
          blocked_by_guardrail: false,
          created_at: "2026-12-15T12:00:00Z",
        },
        assistant_message: {
          id: "m-2",
          conversation_id: "conv-pg-1",
          role: "assistant",
          content: "PostgreSQL लाइव सलाह: आपकी मासिक आय ₹1,45,000 और शुद्ध लाभ ₹42,500 है।",
          language: "Hindi",
          intent: "profit_analysis",
          tools_used: ["finance_summary"],
          citations: [],
          blocked_by_guardrail: false,
          created_at: "2026-12-15T12:00:01Z",
        },
      });
    }
    if (url.endsWith("/advisory/business-plans") && method === "GET") {
      return jsonResponse([
        {
          id: "plan-1",
          business_id: "biz-1",
          owner_id: "u-1",
          title: "Asha Gramin Dairy Growth Plan",
          business_category: "Dairy & Livestock",
          location: "Barabanki, Uttar Pradesh",
          initial_investment: 200000,
          estimated_monthly_revenue: 145000,
          estimated_monthly_expenses: 102500,
          estimated_monthly_profit: 42500,
          payback_months: 5,
          equipment_items: [{ item: "Milk Chiller", estimated_cost_inr: 65000 }],
          expense_breakdown: [{ category: "Fodder", monthly_inr: 50000 }],
          marketing_strategy: { channels: ["Local dairy co-op"] },
          advisory_summary: {
            overview: "Dairy expansion roadmap",
            performance: "29% margin",
            opportunities: ["Value-added paneer"],
            financial_recommendations: ["Maintain working capital reserve"],
            market_demand: "Strong local daily consumption",
            improvements: ["Adopt cold chain billing"],
            action_plan: [{ timeline: "Month 1", action: "Audit cold chain" }],
          },
          is_synthetic_benchmark: true,
          created_at: "2026-12-15T10:00:00Z",
        },
      ]);
    }
    if (url.endsWith("/advisory/opportunities")) {
      return jsonResponse({
        state: "Uttar Pradesh",
        district: "Barabanki",
        available_capital_inr: 200000,
        is_synthetic_benchmark: true,
        benchmark_notice: "Regional rural demand scoring",
        opportunities: [
          {
            opportunity_id: "opp-1",
            title: "Hybrid Rural Kirana & Agri-Input Depot",
            sector: "Retail",
            fit_score: 89,
            min_capital_inr: 80000,
            recommended_capital_inr: 150000,
            capital_readiness_note: "Capital sufficient for launch",
            estimated_monthly_revenue_inr: 120000,
            estimated_monthly_profit_inr: 21600,
            typical_margin_pct: 18,
            demand_drivers: "Strong rural demand cluster",
            key_equipment: [{ item: "Storage Racks", estimated_cost_inr: 25000 }],
            marketing_channels: ["Weekly market promotion"],
          },
        ],
      });
    }
    if (url.endsWith("/operations/digital-twin/simulate")) {
      return jsonResponse({
        id: "twin-pg-1",
        business_id: "biz-1",
        scenario_name: "Festival Demand",
        baseline_monthly_revenue: 145000,
        baseline_monthly_expenses: 102500,
        baseline_monthly_profit: 42500,
        simulated_monthly_revenue: 185000,
        simulated_monthly_expenses: 112000,
        simulated_monthly_profit: 73000,
        monthly_profit_delta: 30500,
        break_even_months: 2,
        projected_series: [
          {
            month_label: "Month +1",
            baseline_profit: 42500,
            simulated_revenue: 185000,
            simulated_expenses: 112000,
            simulated_profit: 73000,
            cumulative_cash: 50000,
          },
        ],
        planned_vs_actual: {
          planned_monthly_revenue: 145000,
          actual_monthly_revenue: 145000,
          revenue_variance_pct: 0,
          planned_monthly_profit: 42500,
          actual_monthly_profit: 42500,
          profit_variance_pct: 0,
          status_label: "On Track (PostgreSQL)",
        },
        growth_recommendations: ["Scale bulk purchase smoothly"],
        is_synthetic_simulation: true,
      });
    }

    if (url.endsWith("/onboarding") && method === "POST") {
      const body = JSON.parse(String(init?.body ?? "{}"));
      return jsonResponse({
        user: {
          id: "u-1",
          full_name: body.full_name,
          email: "asha@ruralbiz.in",
          phone: body.phone,
          state: body.state,
          district: body.district,
          preferred_language: body.preferred_language,
          role: "Entrepreneur",
          is_active: true,
          onboarding_completed: true,
          created_at: "2026-12-15T10:00:00Z",
        },
        business: {
          id: "biz-1",
          owner_id: "u-1",
          name: body.business_name,
          category: body.business_category,
          business_type: body.business_type,
          location: body.business_location,
          state: body.state,
          district: body.district,
          years_of_operation: body.years_of_operation,
          initial_investment: body.initial_investment,
          monthly_revenue: body.monthly_revenue,
          monthly_expenses: body.monthly_expenses,
          employees: body.employees,
          goals: body.goals,
          is_primary: true,
        },
      });
    }

    return jsonResponse({});
  });

  vi.stubGlobal("fetch", fetchMock);
}

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("RuralBiz AI Live PostgreSQL Frontend", () => {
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

  it("redirects unauthenticated access to protected routes directly to Login (no demo bypass)", () => {
    window.history.pushState({}, "", "/dashboard");
    render(<App />);
    expect(screen.getByText(/Sign in to RuralBiz AI/i)).toBeInTheDocument();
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

    fireEvent.click(screen.getByRole("button", { name: /Scheme Discovery/i }));
    expect(screen.getByText(/Government Scheme Directory with Official Citations/i)).toBeInTheDocument();

    fireEvent.click(screen.getAllByLabelText(/Switch to dark mode/i)[0]);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(window.localStorage.getItem("ruralbiz_ai_theme_v1")).toBe("dark");

    fireEvent.click(screen.getByRole("button", { name: "Privacy Policy" }));
    expect(
      screen.getByText(/How RuralBiz AI protects entrepreneur documents and financial data/i),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Understood" }));
  });

  it("renders live Dashboard synced from PostgreSQL API and navigates to Financial Insights calculator", async () => {
    seedAuthenticatedSession();
    stubLiveApiFetch();
    window.history.pushState({}, "", "/dashboard");
    render(<App />);

    expect(
      screen.getByText(/Welcome back! Let's grow your business with RuralBiz AI./i),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("₹1,45,000")).toBeInTheDocument();
    });

    // Server-verified RBAC badge shown (no fake role switcher)
    expect(screen.getByText(/Verified Role: Entrepreneur/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Admin" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("link", { name: /Financial Insights/i }));
    expect(screen.getByText(/Interactive Financial Calculator/i)).toBeInTheDocument();

    const revInput = screen.getByLabelText(/Monthly Revenue \(₹\)/i);
    fireEvent.change(revInput, { target: { value: "200000" } });
    expect(screen.getByText("₹97,500")).toBeInTheDocument();
  });

  it("supports live PostgreSQL Government Schemes search, RAG citations, and Documents verification table", async () => {
    seedAuthenticatedSession();
    stubLiveApiFetch();
    window.history.pushState({}, "", "/government-schemes");
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText("Pradhan Mantri MUDRA Yojana (PMMY)")).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Search government schemes/i), {
      target: { value: "Vishwakarma" },
    });
    await waitFor(() => {
      expect(screen.getByText("PM Vishwakarma Scheme")).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", { name: /Which schemes may be suitable for my business/i }),
    );
    await waitFor(() => {
      expect(screen.getByText(/MUDRA Official Portal/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("link", { name: /Document Verification/i }));
    await waitFor(() => {
      expect(screen.getByText("Udyam_Live_Certificate.pdf")).toBeInTheDocument();
    });
    expect(screen.getByText(/Blockchain Verification Details/i)).toBeInTheDocument();
  });

  it("navigates to System Telemetry inside unified shell and renders live metadata", async () => {
    stubLiveApiFetch();
    window.history.pushState({}, "", "/system");
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/API & DB Connected/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Persisted Database Metadata/i)).toBeInTheDocument();
    expect(screen.getByText("platform_phase")).toBeInTheDocument();
  });

  it("authenticates via Phase 2 /auth/login API and surfaces 401 validation errors", async () => {
    stubLiveApiFetch();
    const baseFetch = globalThis.fetch;
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/auth/login")) {
        const body = JSON.parse(String(init?.body ?? "{}"));
        if (body.password === "wrongpass") {
          return jsonResponse(
            { error: { code: "INVALID_CREDENTIALS", message: "Invalid email or password" } },
            401,
          );
        }
        return jsonResponse({
          access_token: "acc.jwt.token",
          refresh_token: "ref.jwt.token",
          token_type: "bearer",
          expires_in: 900,
          user: {
            id: "u-1",
            full_name: "Asha Devi",
            email: body.email,
            phone: "9876543210",
            state: "Uttar Pradesh",
            district: "Barabanki",
            preferred_language: "Hindi",
            role: "Entrepreneur",
            is_active: true,
            onboarding_completed: true,
            created_at: "2026-12-15T12:00:00Z",
          },
        });
      }
      return baseFetch(input, init);
    });

    vi.stubGlobal("fetch", fetchMock);
    window.history.pushState({}, "", "/login");
    render(<App />);

    fireEvent.change(screen.getByLabelText(/Email Address/i), {
      target: { value: "asha@ruralbiz.in" },
    });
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

  it("renders Business Advisor equipment breakdown and Hyperlocal Opportunities tab from API", async () => {
    seedAuthenticatedSession();
    stubLiveApiFetch();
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
    seedAuthenticatedSession();
    stubLiveApiFetch();
    window.history.pushState({}, "", "/risk-assessment");
    render(<App />);

    expect(screen.getByText(/Business Risk Assessment/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Score/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /User profile menu/i }));
    expect(screen.getByText(/asha@ruralbiz\.in/i)).toBeInTheDocument();
  });

  it("supports Phase 4 transaction anomaly detection and ML forecast on Financial Insights", async () => {
    seedAuthenticatedSession();
    stubLiveApiFetch();
    window.history.pushState({}, "", "/financial-insights");
    render(<App />);

    expect(screen.getByText(/Transaction Ledger & Anomaly Monitor/i)).toBeInTheDocument();

    const amtInput = screen.getByPlaceholderText(/Amount \(₹\)/i);
    fireEvent.change(amtInput, { target: { value: "95000" } });
    fireEvent.click(screen.getByRole("button", { name: /^Add$/i }));

    await waitFor(() => {
      expect(screen.getByText(/PostgreSQL IsolationForest spike flagged/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Run ML Forecast \(6M\)/i }));
    await waitFor(() => {
      expect(screen.getByText("Month +1")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("link", { name: /Risk Assessment/i }));
    expect(screen.getByRole("button", { name: /Run ML Risk Model/i })).toBeInTheDocument();
  });

  it("supports Phase 5 Personalized Scheme Eligibility Engine against PostgreSQL API", async () => {
    seedAuthenticatedSession();
    stubLiveApiFetch();
    window.history.pushState({}, "", "/government-schemes");
    render(<App />);

    expect(screen.getByText(/Personalized Scheme Eligibility Engine/i)).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText(/Woman-owned enterprise/i));
    fireEvent.click(screen.getByRole("button", { name: /Check Scheme Eligibility/i }));

    await waitFor(() => {
      expect(screen.getAllByText(/% Match/i).length).toBeGreaterThanOrEqual(2);
    });
  });

  it("supports Phase 7 Multilingual AI Chat Assistant (EN/HI/BN) and Voice Assistant route", async () => {
    seedAuthenticatedSession();
    stubLiveApiFetch();
    window.history.pushState({}, "", "/ai-assistant");
    render(<App />);

    expect(screen.getByText(/Multilingual AI Chat Assistant/i)).toBeInTheDocument();
    const langSelect = screen.getByLabelText(/Assistant language/i);
    fireEvent.change(langSelect, { target: { value: "Hindi" } });

    const chatBox = screen.getByPlaceholderText(/Ask about profit margins, business plans, or schemes/i);
    fireEvent.change(chatBox, { target: { value: "मेरे व्यवसाय का लाभ बताएं" } });
    fireEvent.click(screen.getByRole("button", { name: /^Send$/i }));

    await waitFor(() => {
      expect(screen.getByText(/PostgreSQL लाइव सलाह/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("link", { name: /Voice Assistant/i }));
    expect(screen.getByText(/Regional Language Voice Assistant/i)).toBeInTheDocument();
  });

  it("supports Phase 8 tamper-evident SHA-256 integrity verification on Documents page", async () => {
    seedAuthenticatedSession();
    stubLiveApiFetch();
    window.history.pushState({}, "", "/documents");
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText("Udyam_Live_Certificate.pdf")).toBeInTheDocument();
    });

    const checkBtn = screen.getByRole("button", { name: /Check Integrity/i });
    fireEvent.click(checkBtn);
    await waitFor(() => {
      expect(screen.getByText(/PostgreSQL & DocumentRegistry SHA-256 Verified/i)).toBeInTheDocument();
    });

    const hashInput = screen.getByLabelText(/Verify SHA-256 fingerprint/i);
    fireEvent.change(hashInput, { target: { value: "0".repeat(64) } });
    fireEvent.click(checkBtn);
    await waitFor(() => {
      expect(screen.getByText(/TAMPER ALERT/i)).toBeInTheDocument();
    });
  });

  it("supports Phase 9 Business Digital Twin What-If Simulator persisted via API", async () => {
    seedAuthenticatedSession();
    stubLiveApiFetch();
    window.history.pushState({}, "", "/digital-twin");
    render(<App />);

    expect(screen.getByText(/Business Digital Twin & What-If Simulator/i)).toBeInTheDocument();
    expect(screen.getByText(/Planned vs Actual Tracking/i)).toBeInTheDocument();

    const demandSlider = screen.getByLabelText(/Demand Volume Shift \(%\)/i);
    fireEvent.change(demandSlider, { target: { value: "40" } });
    fireEvent.click(screen.getByRole("button", { name: /Run & Save Simulation/i }));
    await waitFor(() => {
      expect(screen.getAllByText(/On Track \(PostgreSQL\)/i).length).toBeGreaterThanOrEqual(1);
    });
  });

  it("validates Onboarding steps cleanly and persists business profile via /onboarding API", async () => {
    seedAuthenticatedSession();
    stubLiveApiFetch();
    window.history.pushState({}, "", "/onboarding");
    render(<App />);

    expect(screen.getByText("Personal Information")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Next Step/i }));
    expect(screen.getByText("Business Information")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Next Step/i }));
    expect(screen.getByText("Financial Information")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Next Step/i }));
    expect(screen.getByText("Business Goals")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Complete Onboarding/i }));
    await waitFor(() => {
      expect(
        screen.getByText(/Welcome back! Let's grow your business with RuralBiz AI./i),
      ).toBeInTheDocument();
    });
  });
});
