"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Monitor,
  BarChart3,
  History,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Brain,
  Map,
} from "lucide-react";
import { useTrafficStore } from "@/hooks/useTrafficStore";

const NAV_ITEMS = [
  { icon: Monitor, label: "Live View", id: "live" },
  { icon: Map, label: "Heatmap", id: "map" },
  { icon: BarChart3, label: "Analytics", id: "analytics" },
  { icon: Brain, label: "Explainability", id: "explain" },
  { icon: History, label: "History", id: "history" },
  { icon: AlertTriangle, label: "Alerts", id: "alerts" },
];

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const active = useTrafficStore((s) => s.activeView);
  const setActiveView = useTrafficStore((s) => s.setActiveView);

  return (
    <motion.aside
      className="glass-card flex flex-col py-4 overflow-hidden"
      animate={{ width: collapsed ? 60 : 200 }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
    >
      <nav className="flex-1 flex flex-col gap-1 px-2">
        {NAV_ITEMS.map((item) => {
          const isActive = item.id === active;
          return (
            <motion.button
              key={item.id}
              onClick={() => setActiveView(item.id as "live" | "map" | "analytics" | "explain" | "history" | "alerts")}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? "bg-[var(--accent-blue)]/15 text-[var(--accent-blue)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
              }`}
              whileHover={{ x: 2 }}
              whileTap={{ scale: 0.97 }}
            >
              <item.icon className="w-4.5 h-4.5 shrink-0" />
              <AnimatePresence>
                {!collapsed && (
                  <motion.span
                    initial={{ opacity: 0, width: 0 }}
                    animate={{ opacity: 1, width: "auto" }}
                    exit={{ opacity: 0, width: 0 }}
                    className="whitespace-nowrap overflow-hidden"
                  >
                    {item.label}
                  </motion.span>
                )}
              </AnimatePresence>
              {isActive && (
                <motion.div
                  layoutId="sidebar-indicator"
                  className="absolute left-0 w-0.5 h-5 bg-[var(--accent-blue)] rounded-r"
                />
              )}
            </motion.button>
          );
        })}
      </nav>

      <button
        onClick={() => setCollapsed(!collapsed)}
        className="mx-2 mt-2 p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors"
      >
        {collapsed ? (
          <ChevronRight className="w-4 h-4 mx-auto" />
        ) : (
          <ChevronLeft className="w-4 h-4 mx-auto" />
        )}
      </button>
    </motion.aside>
  );
}
