"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Siren } from "lucide-react";
import { useTrafficStore } from "@/hooks/useTrafficStore";

export default function EmergencyBanner() {
  const emergency = useTrafficStore((s) => s.emergency);

  return (
    <AnimatePresence>
      {emergency.active && (
        <motion.div
          className="w-full rounded-xl overflow-hidden slide-down"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 25 }}
        >
          <div
            className="flex items-center justify-between px-5 py-3"
            style={{
              background:
                "linear-gradient(90deg, #991B1B 0%, #DC2626 50%, #991B1B 100%)",
              backgroundSize: "200% 200%",
              animation: "gradient-flow 3s ease infinite",
            }}
          >
            <div className="flex items-center gap-3">
              <motion.div
                animate={{ rotate: [0, -15, 15, -15, 0] }}
                transition={{ repeat: Infinity, duration: 1 }}
              >
                <Siren className="w-5 h-5 text-white" />
              </motion.div>
              <div>
                <p className="text-sm font-bold text-white">
                  🚑 EMERGENCY VEHICLE DETECTED — Green corridor active
                </p>
                <p className="text-xs text-red-200">
                  Cleared path:{" "}
                  {emergency.cleared_path.length > 0
                    ? emergency.cleared_path
                        .map((p) => p.replace("intersection_", ""))
                        .join(" → ")
                    : "—"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="text-right">
                <p className="text-[10px] text-red-200 uppercase tracking-wider">
                  Clearance in
                </p>
                <motion.p
                  className="text-2xl font-mono font-bold text-white"
                  key={emergency.estimated_clearance_sec}
                  initial={{ scale: 1.3 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 300 }}
                >
                  {emergency.estimated_clearance_sec}s
                </motion.p>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
