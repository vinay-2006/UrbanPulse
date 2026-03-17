"use client";

import { motion } from "framer-motion";
import { useTrafficStore } from "@/hooks/useTrafficStore";

export default function ThroughputGauge() {
  const metrics = useTrafficStore((s) => s.metrics);
  const value = metrics.throughput_vph;
  const maxVal = 2500;
  const fraction = Math.min(value / maxVal, 1);

  const cx = 80;
  const cy = 70;
  const r = 55;
  const startAngle = Math.PI * 0.85;
  const sweep = Math.PI * 0.7;

  const arcPath = (frac: number) => {
    const totalAngle = sweep * 2;
    const angle = startAngle - frac * totalAngle;
    const x1 = cx + r * Math.cos(startAngle);
    const y1 = cy - r * Math.sin(startAngle);
    const x2 = cx + r * Math.cos(angle);
    const y2 = cy - r * Math.sin(angle);
    const largeArc = frac > 0.5 ? 1 : 0;
    return `M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2}`;
  };

  const color =
    fraction > 0.7 ? "#10B981" : fraction > 0.4 ? "#FBBF24" : "#EF4444";

  return (
    <motion.div
      className="glass-card p-4 flex flex-col items-center"
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4, delay: 0.25 }}
    >
      <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-1">
        Throughput
      </h3>

      <svg viewBox="0 0 160 100" className="w-full max-w-[180px]">
        {/* Background arc */}
        <path
          d={arcPath(1)}
          fill="none"
          stroke="#1E293B"
          strokeWidth={8}
          strokeLinecap="round"
        />
        {/* Value arc */}
        <motion.path
          d={arcPath(fraction)}
          fill="none"
          stroke={color}
          strokeWidth={8}
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.8 }}
          style={{ filter: `drop-shadow(0 0 6px ${color}60)` }}
        />
        {/* Value text */}
        <text
          x={cx}
          y={cy + 5}
          textAnchor="middle"
          fill={color}
          fontSize="20"
          fontWeight="700"
          fontFamily="var(--font-mono)"
        >
          {value}
        </text>
        <text
          x={cx}
          y={cy + 18}
          textAnchor="middle"
          fill="#64748B"
          fontSize="8"
        >
          vehicles / hour
        </text>
      </svg>
    </motion.div>
  );
}
