import * as React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Menu, Moon, Sun, X } from "lucide-react";
import { BrandLogo } from "@/assets/logo/BrandLogo";
import { Button } from "@/components/common/Button";
import { useTheme } from "@/context/ThemeContext";

const NAV_LINKS = [
  { label: "Products", href: "#products" },
  { label: "Solutions", href: "#solutions" },
  { label: "Features", href: "#features" },
  { label: "About", href: "#about" },
];

export function PublicNavbar() {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const { theme, toggleTheme } = useTheme();

  return (
    <motion.header
      initial={{ y: -12, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur-sm transition-colors"
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" aria-label="RuralBiz AI Home">
          <BrandLogo showTagline />
        </Link>

        <nav className="hidden md:flex items-center gap-7" aria-label="Landing Navigation">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-ink-muted transition-colors hover:text-[#16A36A] dark:hover:text-[#35C982]"
            >
              {link.label}
            </a>
          ))}
          <Link
            to="/system"
            className="text-sm font-medium text-ink-muted transition-colors hover:text-ink"
          >
            Telemetry
          </Link>
        </nav>

        <div className="hidden md:flex items-center gap-2.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-ink-muted hover:bg-surface-subtle hover:text-ink transition-colors"
          >
            {theme === "dark" ? <Sun className="h-4 w-4 text-[#F5B942]" /> : <Moon className="h-4 w-4" />}
          </button>
          <Link to="/login">
            <Button variant="outline" size="sm">
              Login
            </Button>
          </Link>
          <Link to="/register">
            <Button variant="primary" size="sm">
              Get Started
            </Button>
          </Link>
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-ink"
          >
            {theme === "dark" ? <Sun className="h-4 w-4 text-[#F5B942]" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-ink"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-line bg-surface px-4 py-4 md:hidden">
          <nav className="flex flex-col space-y-2" aria-label="Mobile Landing Navigation">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-ink hover:bg-surface-subtle"
              >
                {link.label}
              </a>
            ))}
            <Link
              to="/system"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-ink-muted hover:bg-surface-subtle"
            >
              System Telemetry
            </Link>
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <Link to="/login" onClick={() => setMobileOpen(false)}>
                <Button variant="outline" className="w-full">
                  Login
                </Button>
              </Link>
              <Link to="/register" onClick={() => setMobileOpen(false)}>
                <Button variant="primary" className="w-full">
                  Get Started
                </Button>
              </Link>
            </div>
          </nav>
        </div>
      )}
    </motion.header>
  );
}
