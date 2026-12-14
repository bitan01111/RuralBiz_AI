import * as React from "react";
import { Header } from "@/components/layout/Header";
import { Sidebar } from "@/components/layout/Sidebar";
import { PageTransition } from "@/components/motion/MotionPrimitives";

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <div className="min-h-screen w-full flex bg-surface-app text-ink transition-colors duration-200">
      {/* Desktop Sidebar (250px expanded -> 76px collapsed) */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ease-out ${
          collapsed ? "w-[76px]" : "w-[250px]"
        }`}
      >
        <div className="sticky top-0 h-screen">
          <Sidebar collapsed={collapsed} onToggleCollapse={() => setCollapsed((p) => !p)} />
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden bg-[#091524]/65 backdrop-blur-[2px]"
          onClick={() => setMobileOpen(false)}
        >
          <div className="h-full w-[260px] bg-surface shadow-elevated" onClick={(e) => e.stopPropagation()}>
            <Sidebar
              collapsed={false}
              onToggleCollapse={() => {}}
              onNavigateMobile={() => setMobileOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Full-viewport remaining width main content */}
      <div className="flex-1 flex flex-col min-w-0">
        <Header onOpenMobileMenu={() => setMobileOpen(true)} />
        <main className="flex-1 w-full px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-7 xl:px-9 xl:py-8">
          <PageTransition>{children}</PageTransition>
        </main>
      </div>
    </div>
  );
}
