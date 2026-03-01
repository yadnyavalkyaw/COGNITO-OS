"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Brain,
  LayoutDashboard,
  Network,
  BookOpen,
  Lightbulb,
  PlusCircle,
  BarChart3,
  Settings,
  Zap,
  ShieldAlert,
  Menu,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  {
    title: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    title: "Ingest Content",
    href: "/ingest",
    icon: PlusCircle,
  },
  {
    title: "Concepts",
    href: "/concepts",
    icon: Lightbulb,
  },
  {
    title: "Knowledge Graph",
    href: "/graph",
    icon: Network,
  },
  {
    title: "Weak Nodes",
    href: "/weak-nodes",
    icon: ShieldAlert,
  },
  {
    title: "Quiz",
    href: "/quiz",
    icon: BookOpen,
  },
  {
    title: "Analytics",
    href: "/analytics",
    icon: BarChart3,
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  return (
    <>
      {/* Mobile Toggle Button */}
      <button
        onClick={() => setIsMobileOpen(!isMobileOpen)}
        className="lg:hidden fixed top-4 left-4 z-50 p-2 rounded-[10px] bg-card border border-border shadow-soft"
        aria-label="Toggle menu"
      >
        {isMobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
      </button>

      {/* Mobile Overlay */}
      {isMobileOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/50 z-40"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "h-full border-r border-border bg-card flex flex-col transition-all duration-300 z-50",
          /* Desktop behavior */
          isCollapsed ? "lg:w-20" : "lg:w-64",
          /* Mobile behavior - full width overlay */
          "fixed lg:relative w-64",
          isMobileOpen ? "left-0" : "-left-64 lg:left-0"
        )}
      >
        {/* Logo */}
        <div className="p-6 border-b border-border">
          <Link href="/dashboard" className="flex items-center gap-3" onClick={() => setIsMobileOpen(false)}>
            <div className="w-10 h-10 rounded-[10px] cognito-gradient flex items-center justify-center flex-shrink-0">
              <Brain className="w-6 h-6 text-white" />
            </div>
            {!isCollapsed && (
              <div className="lg:block">
                <h1 className="font-bold text-lg text-gradient">COGNITO</h1>
                <p className="text-[10px] text-muted-foreground tracking-widest uppercase">
                  OS
                </p>
              </div>
            )}
          </Link>
        </div>

        {/* Collapse Toggle (Desktop only) */}
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="hidden lg:flex absolute -right-3 top-20 w-6 h-6 rounded-full bg-primary items-center justify-center shadow-soft hover:scale-110 transition-transform"
          aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <span className="text-white text-xs">{isCollapsed ? "→" : "←"}</span>
        </button>

        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setIsMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-sm font-medium transition-all duration-200",
                  isActive
                    ? "bg-primary/10 text-primary glow-primary"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted",
                  isCollapsed && "lg:justify-center lg:px-2"
                )}
                title={isCollapsed ? item.title : undefined}
              >
                <item.icon
                  className={cn("w-5 h-5 flex-shrink-0", isActive && "text-primary")}
                />
                {!isCollapsed && (
                  <>
                    <span className="lg:block">{item.title}</span>
                    {item.title === "Quiz" && (
                      <Zap className="w-3 h-3 ml-auto text-mastery-medium" />
                    )}
                  </>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Bottom Section */}
        {!isCollapsed && (
          <div className="p-4 border-t border-border lg:block">
            <div className="glass rounded-[10px] p-3">
              <div className="flex items-center gap-2 mb-2">
                <Zap className="w-4 h-4 text-secondary" />
                <span className="text-xs font-medium">AI Status</span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Concept extraction active. Knowledge graph synced.
              </p>
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
