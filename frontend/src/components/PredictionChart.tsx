"use client";

import { useMemo } from "react";
import { motion } from "framer-motion";
import {
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useTrafficStore } from "@/hooks/useTrafficStore";

export default function PredictionChart() {
  const congestionHistory = useTrafficStore((s) => s.congestionHistory);
  const predictions = useTrafficStore((s) => s.predictions);

  const chartData = useMemo(() => {
    const hist = congestionHistory.map((h, i) => ({
      idx: i,
      label: h.time,
      actual: h.value,
      predicted: null as number | null,
      upper: null as number | null,
      lower: null as number | null,
    }));

    // Append predictions from intersection_A as representative
    const pred = predictions["intersection_A"];
    if (pred) {
      const startIdx = hist.length;
      pred.horizon.forEach((val, i) => {
        hist.push({
          idx: startIdx + i,
          label: `+${(i + 1) * 10}s`,
          actual: null as unknown as number,
          predicted: val,
          upper: pred.confidence_band_upper[i],
          lower: pred.confidence_band_lower[i],
        });
      });
    }

    return hist;
  }, [congestionHistory, predictions]);

  const pred = predictions["intersection_A"];

  return (
    <motion.div
      className="glass-card p-4"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">
          Congestion Forecast
        </h3>
        {pred && (
          <span className="text-xs font-mono text-[var(--text-muted)]">
            Conf: {pred.confidence.toFixed(0)}%
          </span>
        )}
      </div>
      <div className="h-[180px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="actualGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="bandGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.15} />
                <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
            <XAxis
              dataKey="label"
              tick={{ fill: "#64748B", fontSize: 10 }}
              axisLine={{ stroke: "#1E293B" }}
              interval="preserveStartEnd"
            />
            <YAxis
              domain={[0, 100]}
              tick={{ fill: "#64748B", fontSize: 10 }}
              axisLine={{ stroke: "#1E293B" }}
            />
            <Tooltip
              contentStyle={{
                background: "#1A1F2F",
                border: "1px solid #1E293B",
                borderRadius: 8,
                color: "#F1F5F9",
                fontSize: 12,
              }}
            />
            {/* Confidence band */}
            <Area
              type="monotone"
              dataKey="upper"
              stroke="none"
              fill="url(#bandGrad)"
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="lower"
              stroke="none"
              fill="transparent"
              isAnimationActive={false}
            />
            {/* Actual */}
            <Area
              type="monotone"
              dataKey="actual"
              stroke="#3B82F6"
              strokeWidth={2}
              fill="url(#actualGrad)"
              dot={false}
              animationDuration={500}
              connectNulls={false}
            />
            {/* Predicted */}
            <Line
              type="monotone"
              dataKey="predicted"
              stroke="#F59E0B"
              strokeWidth={2}
              strokeDasharray="6 3"
              dot={false}
              animationDuration={500}
              connectNulls={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="flex items-center gap-4 mt-2 text-[10px] text-[var(--text-muted)]">
        <span className="flex items-center gap-1">
          <span className="w-3 h-0.5 bg-[var(--accent-blue)] rounded" /> Historical
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-0.5 bg-[var(--accent-amber)] rounded" style={{ borderStyle: "dashed" }} /> Forecast
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-2 bg-[var(--accent-amber)]/15 rounded" /> Confidence Band
        </span>
      </div>
    </motion.div>
  );
}
