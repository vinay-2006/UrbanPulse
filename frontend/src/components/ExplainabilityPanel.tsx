"use client";

import { motion } from "framer-motion";
import { Brain, ChevronRight } from "lucide-react";
import { useTrafficStore } from "@/hooks/useTrafficStore";

const MODE_COLORS: Record<string, string> = {
  ai: "#10B981",
  hybrid: "#FBBF24",
  fallback: "#EF4444",
};

export default function ExplainabilityPanel() {
  const decisions = useTrafficStore((s) => s.decisions);

  // Group latest decisions by intersection
  const byIntersection: Record<string, typeof decisions> = {};
  for (const d of decisions) {
    if (!byIntersection[d.intersection_id]) {
      byIntersection[d.intersection_id] = [];
    }
    byIntersection[d.intersection_id].push(d);
  }

  const intersections = Object.keys(byIntersection);

  return (
    <motion.div
      className="glass-card p-4"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.1 }}
    >
      <div className="flex items-center gap-2 mb-3">
        <Brain className="w-4 h-4 text-[var(--accent-blue)]" />
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">
          AI Explainability
        </h3>
      </div>

      {intersections.length === 0 ? (
        <p className="text-xs text-[var(--text-muted)]">Waiting for decisions…</p>
      ) : (
        <div className="space-y-3 max-h-[260px] overflow-y-auto pr-1">
          {intersections.map((iid) => {
            const decs = byIntersection[iid];
            const label = iid.replace("intersection_", "Intersection ");
            return (
              <div key={iid}>
                <p className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider mb-1">
                  {label}
                </p>
                <div className="space-y-1">
                  {decs.map((d, i) => (
                    <motion.div
                      key={`${d.lane_id}-${i}`}
                      className="flex items-start gap-2 text-xs font-mono py-1 px-2 rounded"
                      style={{ background: "rgba(255,255,255,0.03)" }}
                      initial={{ opacity: 0, x: -5 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.03 }}
                    >
                      <ChevronRight
                        className="w-3 h-3 mt-0.5 shrink-0"
                        style={{ color: MODE_COLORS[d.mode] }}
                      />
                      <span className="text-[var(--text-secondary)] leading-relaxed">
                        {d.decision_explanation}
                      </span>
                    </motion.div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
