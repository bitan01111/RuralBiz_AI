import * as React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  BookOpenCheck,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  Cpu,
  FileCheck2,
  Languages,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import agricultureImg from "@/assets/images/agriculture-enterprise.webp";
import dairyImg from "@/assets/images/dairy-enterprise.webp";
import foodProcessingImg from "@/assets/images/food-processing.webp";
import heroPhoto from "@/assets/images/hero-entrepreneur.webp";
import ruralShopImg from "@/assets/images/rural-shop.webp";
import { ExpenseChart } from "@/components/charts/ExpenseChart";
import { RevenueChart } from "@/components/charts/RevenueChart";
import { Button } from "@/components/common/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/common/Card";
import {
  AdvisoryIllustration,
  DocumentSecurityIllustration,
  ForecastingIllustration,
  RiskIllustration,
  SchemesIllustration,
} from "@/components/common/FeatureIllustrations";
import { ProgressRing } from "@/components/common/ProgressRing";
import { StatusBadge } from "@/components/common/StatusBadge";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { AnimatedCounter, RevealSection } from "@/components/motion/MotionPrimitives";
import { DEMO_MONTHLY_LEDGER, SAMPLE_GOVERNMENT_SCHEMES } from "@/data/mockData";
import { formatINR } from "@/utils/formatters";

const INTERACTIVE_FEATURES = [
  {
    id: "advisory",
    label: "AI Business Advisory",
    badge: "Phase 3 Active",
    color: "from-[#16865B] to-[#27AE75]",
    title: "Hyperlocal Business Plans & Equipment Costing",
    description:
      "Generate itemized capital allocation, equipment cost estimates, monthly operating budgets, and 90-day action plans tailored to your district.",
    highlights: [
      "District & state resource opportunity fit scoring",
      "Equipment & capex tables denominated in INR",
      "Persisted business plans via FastAPI & SQLAlchemy",
    ],
    route: "/business-advisor",
  },
  {
    id: "forecasting",
    label: "Financial Intelligence",
    badge: "Interactive INR",
    color: "from-[#38BDF8] to-[#6366F1]",
    title: "Cash Flow, Margin & Break-Even Analytics",
    description:
      "Visualize 6-month revenue vs expenses, inspect category distributions, and model break-even timelines before committing working capital.",
    highlights: [
      "Indian numbering system (₹1,50,000) across all ledgers",
      "Multi-series Recharts trend and distribution charts",
      "One-click CSV report export for partner banks",
    ],
    route: "/financial-insights",
  },
  {
    id: "schemes",
    label: "Scheme Discovery",
    badge: "Cited RAG UI",
    color: "from-[#6366F1] to-[#8B5CF6]",
    title: "Government Scheme Directory with Official Citations",
    description:
      "Search Central and State programs such as PM MUDRA, PMEGP, PM Vishwakarma, and Stand-Up India with issuing ministry source links.",
    highlights: [
      "Filter by Central/State, Loan, Subsidy, or Training",
      "Source citations with issuing department & portal URL",
      "Zero invented eligibility guarantees",
    ],
    route: "/government-schemes",
  },
  {
    id: "documents",
    label: "Document Integrity",
    badge: "SHA-256 Trail",
    color: "from-[#F4B942] to-[#16865B]",
    title: "Privacy-First Verification & Tamper-Evident History",
    description:
      "Stage Udyam certificates, bank statements, and masked KYC records with local SHA-256 fingerprinting and verifier audit timelines.",
    highlights: [
      "Drag-and-drop upload with local SHA-256 digest",
      "Human verifier status workflow (Pending → Verified)",
      "No PII or raw documents stored on-chain",
    ],
    route: "/documents",
  },
];

const FEATURE_OVERVIEW_CARDS = [
  {
    title: "AI Business Advisor",
    desc: "District-aware business plan structuring & equipment capex breakdown.",
    illustration: AdvisoryIllustration,
    route: "/business-advisor",
  },
  {
    title: "Financial Intelligence",
    desc: "INR revenue vs expense analytics, margin tracking & CSV reporting.",
    illustration: ForecastingIllustration,
    route: "/financial-insights",
  },
  {
    title: "Risk Assessment",
    desc: "Financial, operational & market risk scoring with mitigation steps.",
    illustration: RiskIllustration,
    route: "/risk-assessment",
  },
  {
    title: "Government Schemes",
    desc: "Searchable Central & State schemes with cited official ministry links.",
    illustration: SchemesIllustration,
    route: "/government-schemes",
  },
  {
    title: "Document Verification",
    desc: "Drag-and-drop uploads, SHA-256 integrity records & audit trails.",
    illustration: DocumentSecurityIllustration,
    route: "/documents",
  },
];

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Register & Onboard",
    desc: "Create your account with state, district, preferred language, and 4-step business baseline.",
    accent: "text-[#16865B] bg-[#DDF5E8] dark:bg-[#27AE75]/15 dark:text-[#27AE75]",
  },
  {
    step: "02",
    title: "Discover Opportunities",
    desc: "Score hyperlocal business ideas and generate an equipment & marketing plan in INR.",
    accent: "text-[#0284C7] bg-[#38BDF8]/15 dark:text-[#38BDF8]",
  },
  {
    step: "03",
    title: "Analyze Cash Flow & Risk",
    desc: "Track margins, simulate Digital Twin scenarios, and check Central/State scheme fit.",
    accent: "text-[#6366F1] bg-[#6366F1]/12 dark:text-[#A5B4FC]",
  },
  {
    step: "04",
    title: "Verify & Scale",
    desc: "Maintain audit-ready documents with SHA-256 integrity proofs for formal credit growth.",
    accent: "text-[#B45309] bg-[#F4B942]/20 dark:text-[#F4B942]",
  },
];

const RURAL_SECTORS = [
  {
    title: "Village Kirana & Provision Stores",
    caption: "Inventory margin control and daily cash-book clarity.",
    image: ruralShopImg,
    alt: "Rural Indian village provision shop with customers and shelves",
  },
  {
    title: "Village Dairy & Collection Centers",
    caption: "Milk procurement ledgers and chiller expansion planning.",
    image: dairyImg,
    alt: "Indian rural dairy entrepreneur keeping a ledger beside stainless steel milk cans",
  },
  {
    title: "Agri-Input & Grain Cooperatives",
    caption: "Seasonal Kharif/Rabi stock planning and storage budgets.",
    image: agricultureImg,
    alt: "Indian rural agricultural entrepreneurs inspecting grain jute sacks",
  },
  {
    title: "Women-Led Food Processing SHGs",
    caption: "Unit costing, packaging scale-up, and PMEGP/PMFME alignment.",
    image: foodProcessingImg,
    alt: "Rural Indian women entrepreneurs packaging spices in a processing workshop",
  },
];

const FAQ_ITEMS = [
  {
    q: "Are financial projections and risk scores guaranteed outcomes?",
    a: "No. All financial projections, Digital Twin simulations, and illustrative risk indicators are decision-support estimates based on user inputs and benchmark templates.",
  },
  {
    q: "Does RuralBiz AI store sensitive personal documents on a blockchain?",
    a: "Never. Raw documents and PII stay off-chain. Only cryptographic SHA-256 hashes and verification status metadata are used for integrity verification.",
  },
  {
    q: "Which Indian languages are supported in the interface?",
    a: "The interface and Voice Assistant support English, Hindi, Bengali, Assamese, and Odia, with graceful fallback when a browser lacks regional speech packs.",
  },
  {
    q: "How does RuralBiz AI handle government scheme accuracy?",
    a: "Every scheme card and assistant response pairs summary guidance with official ministry source titles and direct portal links so entrepreneurs can verify active norms.",
  },
];

export function Landing() {
  const [activeFeatureId, setActiveFeatureId] = React.useState("advisory");
  const [twinDemandBoost, setTwinDemandBoost] = React.useState(12);
  const [twinCostTrim, setTwinCostTrim] = React.useState(5);
  const [openFaq, setOpenFaq] = React.useState<number | null>(0);

  const activeFeature =
    INTERACTIVE_FEATURES.find((f) => f.id === activeFeatureId) ?? INTERACTIVE_FEATURES[0];

  const baseRev = 145000;
  const baseExp = 102500;
  const simRev = Math.round(baseRev * (1 + twinDemandBoost / 100));
  const simExp = Math.round(baseExp * (1 - twinCostTrim / 100));
  const simProfit = simRev - simExp;

  return (
    <div id="top" className="min-h-screen flex flex-col bg-surface-app text-ink">
      {/* 1. Premium Animated Navigation */}
      <PublicNavbar />

      <main className="flex-1">
        {/* 2. Hero Section with Ambient Lighting & Authentic Photo */}
        <section className="relative overflow-hidden border-b border-line ambient-hero-bg">
          <div className="mx-auto grid max-w-[1440px] items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:px-10 lg:py-20">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-6 lg:col-span-6"
            >
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge tone="success">
                  <Sparkles className="h-3 w-3" /> Plan &bull; Grow &bull; Prosper
                </StatusBadge>
                <StatusBadge tone="indigo">AI Fintech for Rural India</StatusBadge>
              </div>

              <h1 className="font-display text-3xl font-extrabold leading-[1.1] tracking-tight text-ink sm:text-5xl xl:text-[54px]">
                Empowering Rural Businesses with{" "}
                <span className="bg-gradient-to-r from-[#16865B] via-[#38BDF8] to-[#6366F1] bg-clip-text text-transparent">
                  Intelligence.
                </span>
              </h1>

              <p className="max-w-xl text-base text-ink-muted leading-relaxed sm:text-lg">
                Smarter business decisions, financial intelligence and verified opportunities for a
                stronger rural economy.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link to="/dashboard">
                  <Button variant="primary" size="lg">
                    Explore Platform
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link to="/register">
                  <Button variant="navy" size="lg">
                    Get Started
                  </Button>
                </Link>
              </div>

              {/* 3. Trusted Platform Capabilities Strip */}
              <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-4 text-xs">
                {[
                  { label: "INR Ledgers", sub: "Indian numbering" },
                  { label: "Cited RAG", sub: "Official portals" },
                  { label: "SHA-256", sub: "Integrity trail" },
                  { label: "5 Languages", sub: "Regional voice" },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl border border-line bg-surface/90 px-3 py-2.5 shadow-card"
                  >
                    <p className="font-semibold text-ink">{item.label}</p>
                    <p className="text-[11px] text-ink-muted">{item.sub}</p>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* Right Hero Composition with Subtle Motion */}
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.55, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              whileHover={{ y: -3 }}
              className="relative lg:col-span-6"
            >
              <div className="overflow-hidden rounded-2xl border border-line bg-surface p-2.5 shadow-ambient">
                <img
                  src={heroPhoto}
                  alt="Indian woman rural micro-entrepreneur at the counter of her village grocery and provision store"
                  width={1200}
                  height={800}
                  loading="eager"
                  className="aspect-[3/2] w-full rounded-xl object-cover"
                />
              </div>

              <div className="mt-4 sm:mt-0 sm:absolute sm:-bottom-5 sm:left-6 rounded-xl border border-line bg-surface p-4 shadow-elevated sm:w-72">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-ink-muted">Sample Monthly Revenue</span>
                  <StatusBadge tone="success">Demo Ledger</StatusBadge>
                </div>
                <div className="mt-1 flex items-baseline justify-between">
                  <span className="font-mono text-2xl font-bold text-ink">
                    <AnimatedCounter value={145000} formatter={(v) => formatINR(v)} />
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#16865B] dark:text-[#27AE75]">
                    <TrendingUp className="h-3.5 w-3.5" /> +7.8%
                  </span>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* 4. Feature Overview with Simple Flat SVG Illustrations */}
        <section id="features" className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 lg:px-10">
          <RevealSection>
            <div className="max-w-2xl space-y-2">
              <StatusBadge tone="indigo">Feature Overview</StatusBadge>
              <h2 className="font-display text-2xl font-bold text-ink sm:text-3xl">
                Five Core Intelligence Pillars for Rural Micro-Enterprises
              </h2>
              <p className="text-sm text-ink-muted sm:text-base">
                Clean, accessible workflows engineered for entrepreneurs, advisors, and partner
                financial institutions.
              </p>
            </div>

            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
              {FEATURE_OVERVIEW_CARDS.map((card) => {
                const Illustration = card.illustration;
                return (
                  <Link key={card.title} to={card.route} className="group">
                    <Card className="h-full overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:shadow-elevated hover:border-[#16865B]/40">
                      <div className="p-3 pb-0">
                        <Illustration />
                      </div>
                      <CardHeader className="pb-2 pt-3">
                        <CardTitle className="text-sm group-hover:text-[#16865B] dark:group-hover:text-[#27AE75] transition-colors">
                          {card.title}
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <p className="text-xs text-ink-muted leading-relaxed">{card.desc}</p>
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>

            {/* Interactive Capability Switcher */}
            <div className="mt-10 grid gap-6 lg:grid-cols-12">
              <div className="space-y-2.5 lg:col-span-5">
                {INTERACTIVE_FEATURES.map((item) => {
                  const active = item.id === activeFeature.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveFeatureId(item.id)}
                      className={`w-full rounded-xl border p-4 text-left transition-all ${
                        active
                          ? "border-[#16865B] bg-surface shadow-elevated"
                          : "border-line bg-surface/60 hover:bg-surface"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display text-sm font-semibold text-ink">
                          {item.label}
                        </span>
                        <StatusBadge tone={active ? "success" : "neutral"}>
                          {item.badge}
                        </StatusBadge>
                      </div>
                      <p className="mt-1 text-xs text-ink-muted line-clamp-2">{item.description}</p>
                    </button>
                  );
                })}
              </div>

              <Card className="lg:col-span-7 overflow-hidden">
                <div className={`h-1.5 w-full bg-gradient-to-r ${activeFeature.color}`} />
                <CardHeader>
                  <StatusBadge tone="info" className="w-fit">
                    {activeFeature.badge}
                  </StatusBadge>
                  <CardTitle className="text-xl pt-1">{activeFeature.title}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-5">
                  <p className="text-sm text-ink-muted leading-relaxed">
                    {activeFeature.description}
                  </p>
                  <ul className="space-y-2.5">
                    {activeFeature.highlights.map((h) => (
                      <li key={h} className="flex items-center gap-2.5 text-sm text-ink">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16865B] dark:text-[#27AE75]" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="pt-2">
                    <Link to={activeFeature.route}>
                      <Button variant="primary">
                        Open {activeFeature.label}
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            </div>
          </RevealSection>
        </section>

        {/* 5, 6 & 7. AI Business Advisor + Financial Intelligence + Risk Assessment */}
        <section id="products" className="border-y border-line bg-surface">
          <div className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 lg:px-10 space-y-10">
            <RevealSection>
              <div className="grid gap-8 lg:grid-cols-12 items-start">
                <div className="space-y-4 lg:col-span-5">
                  <StatusBadge tone="success">AI Advisor &amp; Financial Intelligence</StatusBadge>
                  <h2 className="font-display text-2xl font-bold text-ink sm:text-3xl">
                    Structured Business Plans &amp; INR Cash-Flow Telemetry
                  </h2>
                  <p className="text-sm text-ink-muted leading-relaxed">
                    Monitor monthly revenue against operating expenses, model break-even payback,
                    and generate itemized equipment plans backed by Phase 3 FastAPI persistence.
                  </p>

                  <div className="rounded-xl border border-line bg-surface-subtle p-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-ink flex items-center gap-1.5">
                        <Briefcase className="h-3.5 w-3.5 text-[#16865B]" />
                        Sample Advisory Plan Snapshot
                      </span>
                      <StatusBadge tone="warning">Illustrative</StatusBadge>
                    </div>
                    <p className="text-ink-muted">
                      Dairy Chilling Micro-Center &bull; Recommended Capex:{" "}
                      <span className="font-mono font-semibold text-ink">₹2,20,000</span> &bull;
                      Est. Surplus:{" "}
                      <span className="font-mono font-semibold text-[#16865B] dark:text-[#27AE75]">
                        ₹34,800/mo
                      </span>
                    </p>
                    <Link
                      to="/business-advisor"
                      className="inline-flex items-center gap-1 font-semibold text-[#16865B] dark:text-[#27AE75] hover:underline"
                    >
                      Try Business Plan Generator <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>

                  {/* 7. Risk Assessment Showcase Card */}
                  <Card className="border-line bg-surface-app">
                    <CardContent className="pt-4 flex items-center gap-4">
                      <ProgressRing value={28} size={96} strokeWidth={9} color="#27AE75" sublabel="Risk" />
                      <div className="space-y-1 text-xs">
                        <div className="flex items-center gap-2">
                          <ShieldAlert className="h-4 w-4 text-[#F4B942]" />
                          <span className="font-semibold text-ink">Risk Assessment Engine</span>
                        </div>
                        <p className="text-ink-muted">
                          Evaluates financial, operational, and market exposure with actionable
                          mitigation steps.
                        </p>
                        <Link
                          to="/risk-assessment"
                          className="inline-flex items-center gap-1 font-semibold text-[#6366F1] hover:underline"
                        >
                          Run Risk Check <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <Card className="lg:col-span-7">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="flex items-center gap-2">
                        <BarChart3 className="h-4 w-4 text-[#38BDF8]" />
                        6-Month Revenue vs Expenses (Demo Ledger)
                      </CardTitle>
                      <StatusBadge tone="neutral">Recharts Live</StatusBadge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <RevenueChart data={DEMO_MONTHLY_LEDGER} />
                  </CardContent>
                </Card>
              </div>
            </RevealSection>
          </div>
        </section>

        {/* 8, 9 & 10. Government Scheme Discovery + Document Verification + Business Digital Twin */}
        <section className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 lg:px-10 space-y-12">
          <RevealSection>
            <div className="grid gap-6 lg:grid-cols-3">
              <Card className="relative overflow-hidden">
                <div className="h-1 bg-gradient-to-r from-[#6366F1] to-[#38BDF8]" />
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <BookOpenCheck className="h-5 w-5 text-[#6366F1]" />
                    <StatusBadge tone="indigo">Cited Sources</StatusBadge>
                  </div>
                  <CardTitle className="pt-1">Government Scheme Discovery</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <p className="text-ink-muted">
                    Browse representative Central and State schemes with official ministry citations:
                  </p>
                  <ul className="space-y-2">
                    {SAMPLE_GOVERNMENT_SCHEMES.slice(0, 3).map((s) => (
                      <li
                        key={s.id}
                        className="rounded-lg border border-line bg-surface-subtle px-3 py-2"
                      >
                        <p className="font-semibold text-ink">{s.name}</p>
                        <p className="text-[11px] text-ink-muted">{s.department}</p>
                      </li>
                    ))}
                  </ul>
                  <Link
                    to="/government-schemes"
                    className="inline-flex items-center gap-1 font-semibold text-[#6366F1] hover:underline"
                  >
                    Open Scheme Directory <ArrowRight className="h-3 w-3" />
                  </Link>
                </CardContent>
              </Card>

              <Card className="relative overflow-hidden">
                <div className="h-1 bg-gradient-to-r from-[#16865B] to-[#F4B942]" />
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <FileCheck2 className="h-5 w-5 text-[#16865B]" />
                    <StatusBadge tone="success">SHA-256 Trail</StatusBadge>
                  </div>
                  <CardTitle className="pt-1">Document Verification</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <p className="text-ink-muted">
                    Upload business certificates with local SHA-256 hashing and human verification
                    status tracking:
                  </p>
                  <div className="rounded-lg border border-line bg-surface-subtle p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-ink">Udyam_Certificate.pdf</span>
                      <StatusBadge tone="success">Verified (Demo)</StatusBadge>
                    </div>
                    <p className="font-mono text-[10px] text-ink-muted break-all">
                      SHA-256: 9f86d081884c7d659a2feaa0c55ad015...
                    </p>
                  </div>
                  <Link
                    to="/documents"
                    className="inline-flex items-center gap-1 font-semibold text-[#16865B] dark:text-[#27AE75] hover:underline"
                  >
                    Inspect Document Center <ArrowRight className="h-3 w-3" />
                  </Link>
                </CardContent>
              </Card>

              <Card className="relative overflow-hidden">
                <div className="h-1 bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8]" />
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <Sliders className="h-5 w-5 text-[#8B5CF6]" />
                    <StatusBadge tone="violet">Interactive Twin</StatusBadge>
                  </div>
                  <CardTitle className="pt-1">Business Digital Twin Preview</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <p className="text-ink-muted">
                    Test how demand and cost changes impact monthly operating surplus (Illustrative):
                  </p>
                  <div className="space-y-2">
                    <label className="flex justify-between font-medium text-ink">
                      <span>Seasonal Demand Boost</span>
                      <span className="font-mono text-[#16865B] dark:text-[#27AE75]">
                        +{twinDemandBoost}%
                      </span>
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={35}
                      value={twinDemandBoost}
                      onChange={(e) => setTwinDemandBoost(Number(e.target.value))}
                      aria-label="Seasonal demand boost percentage"
                      className="w-full accent-[#16865B]"
                    />
                    <label className="flex justify-between font-medium text-ink">
                      <span>Wholesale Cost Optimization</span>
                      <span className="font-mono text-[#6366F1]">-{twinCostTrim}%</span>
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={20}
                      value={twinCostTrim}
                      onChange={(e) => setTwinCostTrim(Number(e.target.value))}
                      aria-label="Wholesale cost optimization percentage"
                      className="w-full accent-[#6366F1]"
                    />
                  </div>
                  <div className="rounded-lg bg-surface-subtle p-2.5 flex items-center justify-between">
                    <span className="text-ink-muted">Simulated Surplus</span>
                    <span className="font-mono text-sm font-bold text-[#16865B] dark:text-[#27AE75]">
                      {formatINR(simProfit)}/mo
                    </span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </RevealSection>

          {/* 13. Product Preview with Animated Dashboard */}
          <RevealSection>
            <Card className="overflow-hidden border-line shadow-ambient">
              <div className="flex items-center justify-between border-b border-line bg-surface-subtle/80 px-5 py-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#EF4444]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#F4B942]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#27AE75]" />
                  <span className="ml-2 font-mono text-xs text-ink-muted">
                    ruralbiz.ai/dashboard — Interactive Workspace Preview
                  </span>
                </div>
                <Link to="/dashboard">
                  <Button variant="primary" size="sm">
                    Launch Live Workspace <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
              <CardContent className="p-6 grid gap-6 lg:grid-cols-12 items-center">
                <div className="lg:col-span-4 space-y-3">
                  <StatusBadge tone="success">Unified Enterprise Console</StatusBadge>
                  <h3 className="font-display text-xl font-bold text-ink">
                    Built for Entrepreneurs, Advisors &amp; Administrators
                  </h3>
                  <p className="text-xs text-ink-muted leading-relaxed">
                    Inspect monthly revenue vs profit bars, revenue category breakdown, and risk
                    metrics in Light or Dark theme across desktop and mobile.
                  </p>
                  <div className="grid grid-cols-2 gap-3 pt-1 text-xs">
                    <div className="rounded-lg border border-line bg-surface-subtle p-3">
                      <p className="text-ink-muted">Sample Revenue</p>
                      <p className="font-mono text-base font-bold text-ink">₹1,45,000</p>
                    </div>
                    <div className="rounded-lg border border-line bg-surface-subtle p-3">
                      <p className="text-ink-muted">Est. Margin</p>
                      <p className="font-mono text-base font-bold text-[#16865B] dark:text-[#27AE75]">
                        29.3%
                      </p>
                    </div>
                  </div>
                </div>
                <div className="lg:col-span-8">
                  <ExpenseChart data={DEMO_MONTHLY_LEDGER} />
                </div>
              </CardContent>
            </Card>
          </RevealSection>
        </section>

        {/* 12. Rural Entrepreneurship Impact & Authentic Sector Photography */}
        <section id="solutions" className="border-t border-line bg-surface">
          <div className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 lg:px-10">
            <RevealSection>
              <div className="max-w-2xl space-y-2">
                <StatusBadge tone="info">Rural Entrepreneurship Impact</StatusBadge>
                <h2 className="font-display text-2xl font-bold text-ink sm:text-3xl">
                  Built for Authentic Rural Micro-Enterprises Across India
                </h2>
              </div>

              <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {RURAL_SECTORS.map((sector) => (
                  <Card key={sector.title} className="overflow-hidden group">
                    <div className="overflow-hidden border-b border-line">
                      <img
                        src={sector.image}
                        alt={sector.alt}
                        width={800}
                        height={533}
                        loading="lazy"
                        className="aspect-[3/2] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </div>
                    <div className="p-4 space-y-1">
                      <h3 className="font-display text-sm font-semibold text-ink">{sector.title}</h3>
                      <p className="text-xs text-ink-muted leading-relaxed">{sector.caption}</p>
                    </div>
                  </Card>
                ))}
              </div>
            </RevealSection>
          </div>
        </section>

        {/* 11, 14 & 15. How It Works + FAQ + Strong CTA */}
        <section id="about" className="border-t border-line bg-surface-app">
          <div className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 lg:px-10 space-y-16">
            <RevealSection>
              <div className="max-w-2xl space-y-2">
                <StatusBadge tone="success">4-Step Workflow</StatusBadge>
                <h2 className="font-display text-2xl font-bold text-ink sm:text-3xl">
                  How RuralBiz AI Works
                </h2>
              </div>

              <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {HOW_IT_WORKS.map((item) => (
                  <Card key={item.step} className="p-5 space-y-2.5">
                    <span
                      className={`inline-flex rounded-md px-2.5 py-1 font-mono text-xs font-bold ${item.accent}`}
                    >
                      STEP {item.step}
                    </span>
                    <h3 className="font-display text-base font-semibold text-ink">{item.title}</h3>
                    <p className="text-xs text-ink-muted leading-relaxed">{item.desc}</p>
                  </Card>
                ))}
              </div>
            </RevealSection>

            {/* 14. FAQ Accordion */}
            <RevealSection>
              <div className="mx-auto max-w-3xl space-y-4">
                <div className="text-center space-y-1.5">
                  <StatusBadge tone="navy">FAQ</StatusBadge>
                  <h2 className="font-display text-2xl font-bold text-ink">
                    Frequently Asked Questions
                  </h2>
                </div>

                <div className="space-y-2.5">
                  {FAQ_ITEMS.map((faq, idx) => {
                    const isOpen = openFaq === idx;
                    return (
                      <Card key={faq.q} className="overflow-hidden">
                        <button
                          type="button"
                          onClick={() => setOpenFaq(isOpen ? null : idx)}
                          aria-expanded={isOpen}
                          className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-semibold text-ink hover:bg-surface-subtle/60"
                        >
                          <span>{faq.q}</span>
                          <ChevronDown
                            className={`h-4 w-4 shrink-0 text-ink-muted transition-transform duration-200 ${
                              isOpen ? "rotate-180" : ""
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <div className="border-t border-line px-5 py-3.5 text-xs text-ink-muted leading-relaxed">
                            {faq.a}
                          </div>
                        )}
                      </Card>
                    );
                  })}
                </div>
              </div>
            </RevealSection>

            {/* 15. Strong CTA Banner */}
            <RevealSection>
              <Card className="border-line bg-gradient-to-r from-[#10243A] via-[#133252] to-[#10243A] text-white p-8 sm:p-10">
                <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                  <div className="space-y-2 max-w-xl">
                    <StatusBadge tone="success">Start Building Smarter</StatusBadge>
                    <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
                      Ready to Structure and Grow Your Rural Enterprise?
                    </h2>
                    <p className="text-sm text-slate-300">
                      Explore the full dashboard, generate an itemized INR business plan, or
                      complete onboarding in minutes.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="grid grid-cols-2 gap-3 text-center mr-2">
                      {[
                        { val: 15, label: "Live Routes", icon: Cpu },
                        { val: 5, label: "Languages", icon: Languages },
                        { val: 5, label: "Schemes", icon: BookOpenCheck },
                        { val: 4, label: "RBAC Roles", icon: ShieldCheck },
                      ].map((stat) => {
                        const Icon = stat.icon;
                        return (
                          <div
                            key={stat.label}
                            className="rounded-lg border border-white/10 bg-white/5 px-3 py-2"
                          >
                            <Icon className="mx-auto mb-0.5 h-3.5 w-3.5 text-[#27AE75]" />
                            <p className="font-mono text-sm font-bold text-white">{stat.val}</p>
                            <p className="text-[10px] text-slate-300">{stat.label}</p>
                          </div>
                        );
                      })}
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <Link to="/register">
                        <Button variant="primary" size="lg">
                          Get Started Free <ArrowRight className="h-4 w-4" />
                        </Button>
                      </Link>
                      <Link to="/dashboard">
                        <Button variant="indigo" size="lg">
                          Explore Platform
                        </Button>
                      </Link>
                    </div>
                  </div>
                </div>
              </Card>
            </RevealSection>
          </div>
        </section>
      </main>

      {/* 16. Professional Footer */}
      <PublicFooter />
    </div>
  );
}
