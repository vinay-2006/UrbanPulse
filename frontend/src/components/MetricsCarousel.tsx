"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Timer,
  Leaf,
  Gauge,
  Target,
  Siren,
} from "lucide-react";
import { useTrafficStore } from "@/hooks/useTrafficStore";

function AnimatedNumber({ value, decimals = 1, suffix = "" }: { value: number; decimals?: number; suffix?: string }) {
  const [display, setDisplay] = useState(value);
  const prev = useRef(value);

  useEffect(() => {
    const from = prev.current;
    const diff = value - from;
    if (Math.abs(diff) < 0.01) {
      setDisplay(value);
      prev.current = value;
      return;
    }
    const steps = 20;
    let step = 0;
    const interval = setInterval(() => {
      step++;
      const t = step / steps;
      const eased = t * (2 - t); // ease-out
      setDisplay(from + diff * eased);
      if (step >= steps) {
        clearInterval(interval);
        prev.current = value;
      }
    }, 25);
    return () => clearInterval(interval);
  }, [value]);

  return (
    <span className="count-glow font-mono font-bold">
      {display.toFixed(decimals)}{suffix}
    </span>
  );
}

interface MetricCardProps {
  icon: React.ElementType;
  label: string;
  value: number;
  suffix: string;
  color: string;
  decimals?: number;
}

function MetricCard({ icon: Icon, label, value, suffix, color, decimals = 1 }: MetricCardProps) {
  return (
    <motion.div
      className="glass-card p-3 flex items-center gap-3 min-w-[160px]"
      whileHover={{ scale: 1.03, y: -2 }}
      transition={{ type: "spring", stiffness: 400, damping: 25 }}
    >
      <div
        className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
        style={{ background: `${color}15` }}
      >
        <Icon className="w-4.5 h-4.5" style={{ color }} />
      </div>
      <div className="min-w-0">
        <p className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider truncate">
          {label}
        </p>
        <p className="text-lg" style={{ color }}>
          <AnimatedNumber value={value} decimals={decimals} suffix={suffix} />
        </p>
      </div>
    </motion.div>
  );
}

export default function MetricsCarousel() {
  const metrics = useTrafficStore((s) => s.metrics);
  const emergency = useTrafficStore((s) => s.emergency);

  return (
    <div className="flex gap-3 overflow-x-auto pb-1">
      <MetricCard
        icon={Timer}
        label="Wait Reduction"
        value={metrics.wait_time_reduction_pct}
        suffix="%"
        color="#10B981"
      />
      <MetricCard
        icon={Leaf}
        label="CO₂ Saved"
        value={metrics.co2_saved_kg}
        suffix=" kg"
        color="#22D3EE"
        decimals={2}
      />
      <MetricCard
        icon={Gauge}
        label="Throughput"
        value={metrics.throughput_vph}
        suffix=" v/h"
        color="#3B82F6"
        decimals={0}
      />
      <MetricCard
        icon={Target}
        label="Prediction Accuracy"
        value={metrics.prediction_accuracy}
        suffix="%"
        color="#A78BFA"
      />
      <MetricCard
        icon={Siren}
        label="Emergency"
        value={emergency.active ? 1 : 0}
        suffix={emergency.active ? " ACTIVE" : " clear"}
        color={emergency.active ? "#EF4444" : "#64748B"}
        decimals={0}
      />
    </div>
  );
}
