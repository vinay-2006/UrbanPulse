"use client";

import { motion } from "framer-motion";

interface TrafficLightProps {
  phase: "green" | "yellow" | "red";
  countdown: number;
  size?: number;
}

export default function TrafficLight({
  phase,
  countdown,
  size = 80,
}: TrafficLightProps) {
  const radius = size * 0.38;
  const center = size / 2;
  const circumference = 2 * Math.PI * radius;
  const maxCountdown = phase === "green" ? 25 : phase === "yellow" ? 5 : 10;
  const progress = countdown / maxCountdown;
  const offset = circumference * (1 - progress);

  const lights: { color: string; active: boolean; glow: string }[] = [
    {
      color: "#EF4444",
      active: phase === "red",
      glow: "drop-shadow(0 0 8px #EF4444)",
    },
    {
      color: "#FBBF24",
      active: phase === "yellow",
      glow: "drop-shadow(0 0 8px #FBBF24)",
    },
    {
      color: "#10B981",
      active: phase === "green",
      glow: "drop-shadow(0 0 8px #10B981)",
    },
  ];

  const arcColor =
    phase === "green" ? "#10B981" : phase === "yellow" ? "#FBBF24" : "#EF4444";

  return (
    <div className="flex flex-col items-center gap-2">
      {/* Light housing */}
      <div
        className="relative rounded-xl p-1.5 flex flex-col gap-1 items-center"
        style={{ background: "#111827", border: "1px solid #1E293B" }}
      >
        {lights.map((l, i) => (
          <motion.div
            key={i}
            className="rounded-full"
            style={{
              width: size * 0.2,
              height: size * 0.2,
              background: l.active ? l.color : `${l.color}20`,
              filter: l.active ? l.glow : "none",
            }}
            animate={{ opacity: l.active ? 1 : 0.3 }}
            transition={{ duration: 0.3 }}
          />
        ))}
      </div>

      {/* Countdown ring */}
      <div className="relative" style={{ width: size * 0.6, height: size * 0.6 }}>
        <svg
          viewBox={`0 0 ${size} ${size}`}
          className="w-full h-full -rotate-90"
        >
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="#1E293B"
            strokeWidth={3}
          />
          <motion.circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={arcColor}
            strokeWidth={3}
            strokeLinecap="round"
            strokeDasharray={circumference}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 0.5, ease: "easeInOut" }}
          />
        </svg>
        <span
          className="absolute inset-0 flex items-center justify-center font-mono font-bold text-xs"
          style={{ color: arcColor }}
        >
          {countdown}s
        </span>
      </div>
    </div>
  );
}
