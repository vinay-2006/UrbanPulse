"use client";

import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Terminal } from "lucide-react";
import { useTrafficStore, Decision } from "@/hooks/useTrafficStore";

const MODE_COLORS: Record<string, string> = {
  ai: "#10B981",
  hybrid: "#FBBF24",
  fallback: "#EF4444",
};

export default function DecisionLog() {
  const decisionLog = useTrafficStore((s) => s.decisionLog);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [decisionLog.length]);

  // Show last 20 entries
  const visible = decisionLog.slice(-20);

  return (
    <div className="glass-card p-3 flex flex-col h-full">
      <div className="flex items-center gap-2 mb-2">
        <Terminal className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
        <h3 className="text-xs font-semibold text-[var(--text-primary)]">
          AI Decision Log
        </h3>
        <span className="text-[10px] text-[var(--text-muted)] ml-auto">
          {decisionLog.length} entries
        </span>
      </div>

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto space-y-0.5 font-mono text-[11px] min-h-0"
      >
        <AnimatePresence initial={false}>
          {visible.map((d, i) => (
            <motion.div
              key={`${d.timestamp}-${d.intersection_id}-${d.lane_id}-${i}`}
              className="flex items-start gap-2 px-2 py-1 rounded log-entry-new"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
            >
              <span className="text-[var(--text-muted)] shrink-0 w-14">
                {d.timestamp}
              </span>
              <span
                className="shrink-0 w-1 h-3 rounded-full mt-0.5"
                style={{ background: MODE_COLORS[d.mode] }}
              />
              <span className="text-[var(--text-secondary)] truncate">
                {d.decision_explanation}
              </span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
