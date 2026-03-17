"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  Wifi,
  WifiOff,
  Clock,
  Gauge,
  Cpu,
} from "lucide-react";
import { useTrafficStore } from "@/hooks/useTrafficStore";

const MODE_COLORS: Record<string, { bg: string; text: string; label: string }> = {
  ai: { bg: "bg-emerald-500/20", text: "text-emerald-400", label: "AI Mode" },
  hybrid: { bg: "bg-amber-500/20", text: "text-amber-400", label: "Hybrid" },
  fallback: { bg: "bg-red-500/20", text: "text-red-400", label: "Fallback" },
};

export default function Header() {
  const connected = useTrafficStore((s) => s.connected);
  const metrics = useTrafficStore((s) => s.metrics);
  const timestamp = useTrafficStore((s) => s.timestamp);
  const [localTime, setLocalTime] = useState("");

  useEffect(() => {
    const tick = () =>
      setLocalTime(new Date().toLocaleTimeString("en-US", { hour12: false }));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const modeInfo = MODE_COLORS[metrics.active_mode] || MODE_COLORS.ai;
  const predictionConfidence = Number(metrics.prediction_confidence ?? 0);
  const latencyMs = Number(metrics.latency_ms ?? 0);

  return (
    <header className="glass-card flex items-center justify-between px-5 py-3">
      {/* Logo + Title */}
      <div className="flex items-center gap-3">
        <div className="relative">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[var(--accent-blue)] to-purple-600 flex items-center justify-center">
            <Activity className="w-5 h-5 text-white" />
          </div>
          <div className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 pulse-dot" />
        </div>
        <div>
          <h1 className="text-lg font-bold tracking-tight bg-gradient-to-r from-white to-[var(--text-secondary)] bg-clip-text text-transparent">
            UrbanPulse
          </h1>
          <p className="text-[10px] text-[var(--text-muted)] -mt-0.5 tracking-widest uppercase">
            Traffic Intelligence
          </p>
        </div>
      </div>

      {/* Center: Time + Mode */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
          <Clock className="w-3.5 h-3.5" />
          <span className="font-mono text-xs">{localTime}</span>
          {timestamp && (
            <span className="text-[var(--text-muted)] font-mono text-xs">
              | SIM {timestamp}
            </span>
          )}
        </div>

        <motion.div
          className={`px-3 py-1 rounded-full text-xs font-semibold ${modeInfo.bg} ${modeInfo.text}`}
          key={metrics.active_mode}
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 500, damping: 25 }}
        >
          <Cpu className="w-3 h-3 inline mr-1 -mt-0.5" />
          {modeInfo.label}
        </motion.div>

        <span className="hidden lg:inline px-2 py-1 rounded-full text-[10px] font-semibold border border-[var(--border-subtle)] text-[var(--text-secondary)]">
          {metrics.control_mode === "fixed" ? "Baseline Control" : "Adaptive Control"}
        </span>

        <div className="hidden xl:flex items-center gap-2 text-[10px] text-[var(--text-muted)] font-mono">
          <span>Prediction Confidence: {predictionConfidence.toFixed(0)}%</span>
          {metrics.mode_reason && <span>| {metrics.mode_reason}</span>}
        </div>
      </div>

      {/* Right: Status + Latency */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-1.5 text-xs">
          <Gauge className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          <span className="font-mono text-[var(--text-secondary)]">
            {latencyMs.toFixed(0)}ms
          </span>
        </div>

        <div
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium ${
            connected
              ? "bg-emerald-500/15 text-emerald-400"
              : "bg-red-500/15 text-red-400"
          }`}
        >
          {connected ? (
            <>
              <Wifi className="w-3.5 h-3.5 pulse-dot" />
              Online
            </>
          ) : (
            <>
              <WifiOff className="w-3.5 h-3.5" />
              Offline
            </>
          )}
        </div>
      </div>
    </header>
  );
}
