import * as React from "react";
import { Link } from "react-router-dom";
import { Mail, MapPin, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/assets/logo/BrandLogo";
import { Button } from "@/components/common/Button";
import { Modal } from "@/components/common/Modal";

type PolicyDialog = "contact" | "privacy" | "terms" | null;

export function PublicFooter() {
  const [activeModal, setActiveModal] = React.useState<PolicyDialog>(null);

  return (
    <footer className="border-t border-line bg-[#091524] text-slate-200">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2 space-y-3">
            <BrandLogo showTagline darkSurface />
            <p className="max-w-md text-sm text-slate-300 leading-relaxed">
              RuralBiz AI is an AI-driven hyper-local business advisory and financial intelligence
              platform built for rural micro-entrepreneurs across India.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#35C982]" /> Built for Rural India
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#38BDF8]" /> Privacy-First Architecture
              </span>
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="font-display text-sm font-semibold text-white">Platform</h4>
            <ul className="space-y-2 text-sm text-slate-300">
              <li>
                <a href="#products" className="hover:text-[#35C982] transition-colors">
                  Products &amp; Digital Twin
                </a>
              </li>
              <li>
                <a href="#features" className="hover:text-[#35C982] transition-colors">
                  Interactive Features
                </a>
              </li>
              <li>
                <a href="#solutions" className="hover:text-[#35C982] transition-colors">
                  Rural Solutions
                </a>
              </li>
              <li>
                <Link to="/system" className="hover:text-[#35C982] transition-colors">
                  System Telemetry
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="font-display text-sm font-semibold text-white">Governance &amp; Legal</h4>
            <ul className="space-y-2 text-sm text-slate-300">
              <li>
                <button
                  type="button"
                  onClick={() => setActiveModal("contact")}
                  className="hover:text-[#35C982] transition-colors"
                >
                  Contact
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActiveModal("privacy")}
                  className="hover:text-[#35C982] transition-colors"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActiveModal("terms")}
                  className="hover:text-[#35C982] transition-colors"
                >
                  Terms and Conditions
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-800 pt-6 text-xs text-slate-400 sm:flex-row">
          <p>&copy; {new Date().getFullYear()} RuralBiz AI. All rights reserved.</p>
          <p>Enterprise SaaS Platform &mdash; Illustrative benchmarks are explicitly labeled.</p>
        </div>
      </div>

      <Modal
        open={activeModal === "contact"}
        onClose={() => setActiveModal(null)}
        title="Contact RuralBiz AI"
        description="Reach the product engineering & rural advisory team"
        footer={
          <Button variant="primary" size="sm" onClick={() => setActiveModal(null)}>
            Close
          </Button>
        }
      >
        <div className="space-y-3">
          <p className="text-ink">
            For institutional partnerships, rural bank pilot evaluations, or technical documentation:
          </p>
          <div className="rounded-lg border border-line bg-surface-subtle p-3.5 text-sm space-y-1.5">
            <p className="flex items-center gap-2 font-medium text-ink">
              <Mail className="h-4 w-4 text-[#16A36A]" /> support@ruralbiz-ai.example
            </p>
            <p className="text-xs text-ink-muted">
              Supported languages: English, Hindi, Bengali, Assamese, and Odia.
            </p>
          </div>
        </div>
      </Modal>

      <Modal
        open={activeModal === "privacy"}
        onClose={() => setActiveModal(null)}
        title="Privacy Policy"
        description="How RuralBiz AI protects entrepreneur documents and financial data"
        footer={
          <Button variant="primary" size="sm" onClick={() => setActiveModal(null)}>
            Understood
          </Button>
        }
      >
        <ul className="list-disc space-y-2 pl-5 text-ink">
          <li>
            Raw identity documents, bank statements, and personal financial ledgers are never stored
            on blockchains—only cryptographic SHA-256 fingerprints are recorded.
          </li>
          <li>
            Authenticated sessions store user credentials, consent records, and business ledgers
            in PostgreSQL with JWT rotation and RBAC ownership isolation.
          </li>
          <li>
            Uploaded documents undergo private OCR extraction and PII masking before SHA-256
            fingerprints are anchored on-chain.
          </li>
        </ul>
      </Modal>

      <Modal
        open={activeModal === "terms"}
        onClose={() => setActiveModal(null)}
        title="Terms and Conditions"
        description="Advisory disclaimer and scheme eligibility notice"
        footer={
          <Button variant="primary" size="sm" onClick={() => setActiveModal(null)}>
            Close
          </Button>
        }
      >
        <ul className="list-disc space-y-2 pl-5 text-ink">
          <li>
            Financial forecasts, Digital Twin scenarios, and AI recommendations are decision-support
            estimates, not guaranteed financial or legal advice.
          </li>
          <li>
            Government scheme eligibility and benefits are verified exclusively against official
            issuing ministry portals; final approval rests with the respective authority.
          </li>
          <li>
            SHA-256 document hashing proves file integrity only and does not replace official issuer
            authentication.
          </li>
        </ul>
      </Modal>
    </footer>
  );
}
