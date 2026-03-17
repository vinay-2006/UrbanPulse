"use client";

import { motion } from "framer-motion";
import { Car, AlertTriangle, Truck, Bus } from "lucide-react";
import { useTrafficStore, Lane, IntersectionState } from "@/hooks/useTrafficStore";
import TrafficLight from "./TrafficLight";

const INTERSECTION_LABELS: Record<string, string> = {
  intersection_A: "Panjagutta Circle",
  intersection_B: "Ameerpet Junction",
  intersection_C: "HITEC City Junction",
};

const LANE_DIRECTIONS = ["North", "East", "South", "West"];

function getCongestionColor(val: number): string {
  if (val < 40) return "var(--congestion-green)";
  if (val < 70) return "var(--congestion-yellow)";
  return "var(--congestion-red)";
}

function LaneStrip({ lane, direction }: { lane: Lane; direction: string }) {
  const color = getCongestionColor(lane.congestion);
  return (
    <motion.div
      className="relative flex items-center gap-3 px-3 py-2 rounded-lg"
      style={{ background: `${color}10`, borderLeft: `3px solid ${color}` }}
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3 }}
    >
      {lane.is_degraded && (
        <div className="absolute inset-0 rounded-lg opacity-20 pointer-events-none"
          style={{
            background: `repeating-linear-gradient(45deg, transparent, transparent 4px, ${color}40 4px, ${color}40 8px)`,
          }}
        />
      )}
      <div className="flex items-center gap-2 min-w-[80px]">
        <span className="text-xs font-medium text-[var(--text-secondary)]">{direction}</span>
        {lane.is_degraded && <AlertTriangle className="w-3 h-3 text-amber-400" />}
      </div>
      <div className="flex-1">
        <div className="h-1.5 rounded-full bg-[var(--bg-primary)] overflow-hidden">
          <motion.div
            className="h-full rounded-full"
            style={{ background: color }}
            animate={{ width: `${lane.congestion}%` }}
            transition={{ duration: 0.5 }}
          />
        </div>
      </div>
      <div className="flex items-center gap-3 text-xs font-mono">
        <span style={{ color }}>{lane.congestion.toFixed(0)}%</span>
        <span className="text-[var(--text-muted)] flex items-center gap-1">
          <Car className="w-3 h-3" />{lane.vehicle_count}
        </span>
        <span className="text-[var(--text-muted)]">Q:{lane.queue}</span>
      </div>
    </motion.div>
  );
}

function IntersectionCard({
  intersectionId,
  lanes,
  state,
}: {
  intersectionId: string;
  lanes: Lane[];
  state?: IntersectionState;
}) {
  return (
    <motion.div
      className="glass-card p-4 flex flex-col gap-3"
      whileHover={{ scale: 1.005 }}
      transition={{ type: "spring", stiffness: 400, damping: 30 }}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            {INTERSECTION_LABELS[intersectionId] || intersectionId}
          </h3>
          {state?.green_wave_active && (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-medium">
              🌊 Green Wave
            </span>
          )}
        </div>
        {state && (
          <TrafficLight
            phase={state.traffic_light_phase}
            countdown={state.countdown_sec}
            size={60}
          />
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        {lanes.map((lane, i) => (
          <LaneStrip
            key={lane.lane_id}
            lane={lane}
            direction={LANE_DIRECTIONS[i] || `Lane ${i + 1}`}
          />
        ))}
      </div>
    </motion.div>
  );
}

export default function SimulationView() {
  const lanes = useTrafficStore((s) => s.lanes);
  const intersectionStates = useTrafficStore((s) => s.intersectionStates);
  const intersectionIds = Object.keys(lanes);

  if (intersectionIds.length === 0) {
    return (
      <div className="glass-card p-8 flex items-center justify-center text-[var(--text-muted)]">
        <div className="text-center">
          <Car className="w-8 h-8 mx-auto mb-2 opacity-40" />
          <p className="text-sm">Waiting for simulation data…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Corridor visual connector */}
      <div className="flex items-center gap-2 px-2">
        <span className="text-[10px] text-[var(--text-muted)] uppercase tracking-widest">
          Corridor View
        </span>
        <div className="flex-1 flex items-center gap-1">
          {intersectionIds.map((id, i) => (
            <div key={id} className="flex items-center gap-1 flex-1">
              <div className="w-2 h-2 rounded-full bg-[var(--accent-blue)]" />
              {i < intersectionIds.length - 1 && (
                <div className="flex-1 h-px bg-gradient-to-r from-[var(--accent-blue)] to-[var(--accent-blue)]/20" />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Intersection cards */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-3">
        {intersectionIds.map((id) => (
          <IntersectionCard
            key={id}
            intersectionId={id}
            lanes={lanes[id]}
            state={intersectionStates[id]}
          />
        ))}
      </div>
    </div>
  );
}
