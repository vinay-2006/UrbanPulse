"use client";

import { create } from "zustand";

/* -----------------------------------------------------------------------
   Types
----------------------------------------------------------------------- */

export interface Vehicle {
  type: string;
  bbox: number[];
}

export interface Lane {
  lane_id: string;
  congestion: number;
  queue: number;
  speed: number;
  vehicle_count: number;
  vehicles: Vehicle[];
  is_degraded: boolean;
}

export interface LaneUpdate {
  type: string;
  intersection_id: string;
  lanes: Lane[];
}

export interface Prediction {
  intersection_id: string;
  horizon: number[];
  confidence: number;
  confidence_band_upper: number[];
  confidence_band_lower: number[];
  timestamp: string;
}

export interface Decision {
  intersection_id: string;
  lane_id: string;
  green_duration: number;
  mode: "ai" | "hybrid" | "fallback";
  confidence: number;
  decision_explanation: string;
  timestamp: string;
}

export interface IntersectionState {
  intersection_id: string;
  traffic_light_phase: "green" | "yellow" | "red";
  countdown_sec: number;
  degraded_lanes: string[];
  green_wave_active: boolean;
}

export interface SystemMetrics {
  latency_ms: number;
  wait_time_reduction_pct: number;
  co2_saved_kg: number;
  throughput_vph: number;
  prediction_accuracy: number;
  active_mode: "ai" | "hybrid" | "fallback";
  control_mode: "adaptive" | "fixed";
  mode_reason: string;
  prediction_confidence: number;
}

export interface Emergency {
  active: boolean;
  estimated_clearance_sec: number;
  cleared_path: string[];
}

export interface WaitTimeEntry {
  cycle: number;
  fixed: number;
  ai: number;
}

/* -----------------------------------------------------------------------
   Store
----------------------------------------------------------------------- */

interface TrafficState {
  // Data keyed by intersection_id
  lanes: Record<string, Lane[]>;
  predictions: Record<string, Prediction>;
  intersectionStates: Record<string, IntersectionState>;

  // Global
  decisions: Decision[];
  decisionLog: Decision[];
  emergency: Emergency;
  metrics: SystemMetrics;
  waitTimeComparison: WaitTimeEntry[];
  connected: boolean;
  timestamp: string;
  activeView: "live" | "map" | "analytics" | "explain" | "history" | "alerts";

  // Historical congestion for prediction chart
  congestionHistory: { time: string; value: number }[];

  // Actions
  processMessage: (data: any) => void;
  setConnected: (val: boolean) => void;
  setActiveView: (view: "live" | "map" | "analytics" | "explain" | "history" | "alerts") => void;
}

export const useTrafficStore = create<TrafficState>((set, get) => ({
  lanes: {},
  predictions: {},
  intersectionStates: {},
  decisions: [],
  decisionLog: [],
  emergency: { active: false, estimated_clearance_sec: 0, cleared_path: [] },
  metrics: {
    latency_ms: 0,
    wait_time_reduction_pct: 0,
    co2_saved_kg: 0,
    throughput_vph: 0,
    prediction_accuracy: 0,
    active_mode: "ai",
    control_mode: "adaptive",
    mode_reason: "",
    prediction_confidence: 0,
  },
  waitTimeComparison: [],
  connected: false,
  timestamp: "",
  activeView: "live",
  congestionHistory: [],

  setConnected: (val) => set({ connected: val }),
  setActiveView: (view) => set({ activeView: view }),

  processMessage: (data) => {
    const updates: Partial<TrafficState> = {};

    if (data.timestamp) updates.timestamp = data.timestamp;

    // Lane updates
    if (data.lane_updates) {
      const lanes = { ...get().lanes };
      for (const lu of data.lane_updates) {
        lanes[lu.intersection_id] = lu.lanes;
      }
      updates.lanes = lanes;

      // Track average congestion for history chart
      const allLanes = Object.values(lanes).flat();
      if (allLanes.length > 0) {
        const avg =
          allLanes.reduce((s, l) => s + l.congestion, 0) / allLanes.length;
        const hist = [...get().congestionHistory, { time: data.timestamp, value: Math.round(avg * 10) / 10 }];
        updates.congestionHistory = hist.slice(-30);
      }
    }

    // Predictions
    if (data.predictions) {
      const preds = { ...get().predictions };
      for (const iid of Object.keys(data.predictions)) {
        preds[iid] = data.predictions[iid];
      }
      updates.predictions = preds;
    }

    // Intersection states
    if (data.intersection_states) {
      const states = { ...get().intersectionStates };
      for (const s of data.intersection_states) {
        states[s.intersection_id] = s;
      }
      updates.intersectionStates = states;
    }

    // Decisions
    if (data.decisions) {
      updates.decisions = data.decisions;
      const log = [...get().decisionLog, ...data.decisions];
      updates.decisionLog = log.slice(-100);
    }

    // Emergency
    if (data.emergency) updates.emergency = data.emergency;

    // Metrics (merge to preserve defaults when payload is partial)
    if (data.metrics) {
      updates.metrics = {
        ...get().metrics,
        ...data.metrics,
      };
    }

    // Wait time comparison
    if (data.wait_time_comparison) updates.waitTimeComparison = data.wait_time_comparison;

    set(updates);
  },
}));
