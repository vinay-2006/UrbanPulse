"use client";

import { motion } from "framer-motion";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { useTrafficStore } from "@/hooks/useTrafficStore";

export default function WaitTimeChart() {
  const waitTimeComparison = useTrafficStore((s) => s.waitTimeComparison);

  return (
    <motion.div
      className="glass-card p-4"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.2 }}
    >
      <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-3">
        Wait Time: Fixed vs AI
      </h3>
      <div className="h-[160px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={waitTimeComparison}
            margin={{ top: 5, right: 10, left: -20, bottom: 0 }}
            barGap={2}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
            <XAxis
              dataKey="cycle"
              tick={{ fill: "#64748B", fontSize: 10 }}
              axisLine={{ stroke: "#1E293B" }}
              label={{ value: "Cycle", position: "insideBottom", fill: "#64748B", fontSize: 10, offset: 0 }}
            />
            <YAxis
              tick={{ fill: "#64748B", fontSize: 10 }}
              axisLine={{ stroke: "#1E293B" }}
              label={{ value: "Sec", angle: -90, position: "insideLeft", fill: "#64748B", fontSize: 10 }}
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
            <Legend
              wrapperStyle={{ fontSize: 10, color: "#94A3B8" }}
              iconType="circle"
              iconSize={6}
            />
            <Bar
              dataKey="fixed"
              name="Fixed-Time"
              fill="#EF4444"
              radius={[3, 3, 0, 0]}
              animationDuration={500}
            />
            <Bar
              dataKey="ai"
              name="AI-Adaptive"
              fill="#10B981"
              radius={[3, 3, 0, 0]}
              animationDuration={500}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </motion.div>
  );
}
