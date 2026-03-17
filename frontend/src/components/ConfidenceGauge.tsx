"use client";

import { motion } from "framer-motion";
import { useTrafficStore } from "@/hooks/useTrafficStore";

const MODE_META: Record<string, { color: string; label: string; bg: string }> = {
  ai: { color: "#10B981", label: "AI", bg: "rgba(16,185,129,0.15)" },
  hybrid: { color: "#FBBF24", label: "HYB", bg: "rgba(251,191,36,0.15)" },
  fallback: { color: "#EF4444", label: "FBK", bg: "rgba(239,68,68,0.15)" },
};

export default function ConfidenceGauge() {
  const metrics = useTrafficStore((s) => s.metrics);
  const predictions = useTrafficStore((s) => s.predictions);

  const pred = predictions["intersection_A"];
  const confidence = pred?.confidence ?? 85;
  const mode = metrics.active_mode || "ai";
  const modeMeta = MODE_META[mode] || MODE_META.ai;

  // Semi-circular gauge
  const gaugeRadius = 60;
  const cx = 80;
  const cy = 75;
  const startAngle = Math.PI;          // 180° (left)
  const endAngle = 0;                  // 0° (right)
  const fraction = confidence / 100;

  // Arc path for background
  const describeArc = (frac: number) => {
    const angle = startAngle - frac * Math.PI;
    const x = cx + gaugeRadius * Math.cos(angle);
    const y = cy - gaugeRadius * Math.sin(angle);
    const startX = cx + gaugeRadius * Math.cos(startAngle);
    const startY = cy - gaugeRadius * Math.sin(startAngle);
    const largeArc = frac > 0.5 ? 1 : 0;
    return `M ${startX} ${startY} A ${gaugeRadius} ${gaugeRadius} 0 ${largeArc} 1 ${x} ${y}`;
  };

  // Needle
  const needleAngle = startAngle - fraction * Math.PI;
  const needleLen = gaugeRadius - 8;
  const nx = cx + needleLen * Math.cos(needleAngle);
  const ny = cy - needleLen * Math.sin(needleAngle);

  // Color based on confidence
  const gaugeColor =
    confidence >= 75 ? "#10B981" : confidence >= 50 ? "#FBBF24" : "#EF4444";

  return (
    <motion.div
      className="glass-card p-4 flex flex-col items-center"
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4 }}
    >
      <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-1">
        AI Confidence
      </h3>

      <svg viewBox="0 0 160 95" className="w-full max-w-[200px]">
        {/* Background arc */}
        <path
          d={describeArc(1)}
          fill="none"
          stroke="#1E293B"
          strokeWidth={10}
          strokeLinecap="round"
        />
        {/* Value arc */}
        <motion.path
          d={describeArc(fraction)}
          fill="none"
          stroke={gaugeColor}
          strokeWidth={10}
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          style={{ filter: `drop-shadow(0 0 6px ${gaugeColor}60)` }}
        />
        {/* Needle */}
        <motion.line
          x1={cx}
          y1={cy}
          x2={nx}
          y2={ny}
          stroke={gaugeColor}
          strokeWidth={2}
          strokeLinecap="round"
          animate={{ x2: nx, y2: ny }}
          transition={{ type: "spring", stiffness: 120, damping: 20 }}
        />
        <circle cx={cx} cy={cy} r={4} fill={gaugeColor} />
        {/* Value text */}
        <text
          x={cx}
          y={cy + 20}
          textAnchor="middle"
          fill={gaugeColor}
          fontSize="18"
          fontWeight="700"
          fontFamily="var(--font-mono)"
        >
          {confidence.toFixed(0)}%
        </text>
      </svg>

      {/* Mode badge */}
      <motion.div
        className="px-3 py-1 rounded-full text-xs font-bold"
        style={{ background: modeMeta.bg, color: modeMeta.color }}
        key={mode}
        initial={{ scale: 0.8 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 400 }}
      >
        {modeMeta.label} Mode
      </motion.div>
    </motion.div>
  );
}
