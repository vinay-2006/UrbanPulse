"use client";

import { motion } from "framer-motion";
import {
  Siren,
  Ban,
  CloudOff,
  TrendingUp,
  Construction,
} from "lucide-react";
import { useTrafficStore } from "@/hooks/useTrafficStore";

interface WhatIfPanelProps {
  sendCommand: (command: string, params?: Record<string, unknown>) => void;
}

const TOGGLES = [
  {
    id: "trigger_emergency",
    label: "Trigger Emergency",
    icon: Siren,
    color: "#EF4444",
    description: "Simulate emergency vehicle on corridor",
  },
  {
    id: "block_lane",
    label: "Block Lane 2",
    icon: Ban,
    color: "#F59E0B",
    description: "Close Lane 2 to traffic",
  },
  {
    id: "camera_failure",
    label: "Camera Failure",
    icon: CloudOff,
    color: "#8B5CF6",
    description: "Simulate vision system offline",
  },
  {
    id: "surge_traffic",
    label: "Surge Traffic",
    icon: TrendingUp,
    color: "#3B82F6",
    description: "Increase traffic volume 2×",
  },
  {
    id: "degrade_lane",
    label: "Degrade Lane 1",
    icon: Construction,
    color: "#F97316",
    description: "Reduce lane capacity (road damage)",
  },
];

export default function WhatIfPanel({ sendCommand }: WhatIfPanelProps) {
  const controlMode = useTrafficStore((s) => s.metrics.control_mode);

  return (
    <motion.div
      className="glass-card p-4"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.15 }}
    >
      <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-3">
        ⚡ What-If Scenarios
      </h3>

      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <motion.button
            onClick={() => sendCommand("set_control_mode", { mode: "adaptive" })}
            className={`px-3 py-2 rounded-lg text-xs font-medium border text-emerald-400 hover:bg-emerald-500/10 ${
              controlMode === "adaptive" ? "border-emerald-400 bg-emerald-500/15" : "border-emerald-500/30"
            }`}
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
          >
            Adaptive Mode
          </motion.button>
          <motion.button
            onClick={() => sendCommand("set_control_mode", { mode: "fixed" })}
            className={`px-3 py-2 rounded-lg text-xs font-medium border text-red-400 hover:bg-red-500/10 ${
              controlMode === "fixed" ? "border-red-400 bg-red-500/15" : "border-red-500/30"
            }`}
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
          >
            Fixed-Time Baseline
          </motion.button>
        </div>

        <motion.button
          onClick={() => sendCommand("clear_emergency")}
          className="w-full px-3 py-2 rounded-lg text-xs font-medium border border-slate-500/30 text-slate-300 hover:bg-slate-500/10"
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.98 }}
        >
          Clear Emergency
        </motion.button>

        {TOGGLES.map((t) => (
          <motion.button
            key={t.id}
            onClick={() => sendCommand(t.id)}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors hover:bg-[var(--bg-surface-hover)]"
            style={{ border: `1px solid ${t.color}20` }}
            whileHover={{ scale: 1.01, x: 2 }}
            whileTap={{ scale: 0.98 }}
          >
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
              style={{ background: `${t.color}15` }}
            >
              <t.icon className="w-4 h-4" style={{ color: t.color }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-[var(--text-primary)]">
                {t.label}
              </p>
              <p className="text-[10px] text-[var(--text-muted)] truncate">
                {t.description}
              </p>
            </div>
          </motion.button>
        ))}
      </div>
    </motion.div>
  );
}
