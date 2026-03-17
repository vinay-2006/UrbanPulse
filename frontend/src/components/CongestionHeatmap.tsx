"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { useTrafficStore } from "@/hooks/useTrafficStore";

/* Leaflet must be loaded client-side only */
const MapContainer = dynamic(
  () => import("react-leaflet").then((m) => m.MapContainer),
  { ssr: false },
);
const TileLayer = dynamic(
  () => import("react-leaflet").then((m) => m.TileLayer),
  { ssr: false },
);
const CircleMarker = dynamic(
  () => import("react-leaflet").then((m) => m.CircleMarker),
  { ssr: false },
);
const Polyline = dynamic(
  () => import("react-leaflet").then((m) => m.Polyline),
  { ssr: false },
);
const Popup = dynamic(
  () => import("react-leaflet").then((m) => m.Popup),
  { ssr: false },
);

/* Hyderabad high-traffic junctions */
const INTERSECTION_META: Record<string, { name: string; coords: [number, number] }> = {
  intersection_A: { name: "Panjagutta Circle", coords: [17.4282, 78.4502] },
  intersection_B: { name: "Ameerpet Junction", coords: [17.4375, 78.4483] },
  intersection_C: { name: "HITEC City Junction", coords: [17.4507, 78.3806] },
};

function getCongestionColor(val: number): string {
  if (val < 40) return "#10B981";
  if (val < 70) return "#FBBF24";
  return "#EF4444";
}

function getPhaseColor(phase?: "green" | "yellow" | "red"): string {
  if (phase === "green") return "#10B981";
  if (phase === "yellow") return "#FBBF24";
  if (phase === "red") return "#EF4444";
  return "#64748B";
}

export default function CongestionHeatmap() {
  const lanes = useTrafficStore((s) => s.lanes);
  const emergency = useTrafficStore((s) => s.emergency);
  const intersectionStates = useTrafficStore((s) => s.intersectionStates);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return (
      <motion.div
        className="glass-card p-4 h-[260px] flex items-center justify-center text-[var(--text-muted)] text-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
      >
        Loading map…
      </motion.div>
    );
  }

  // Compute average congestion per intersection
  const intersectionAvg: Record<string, number> = {};
  for (const [iid, laneList] of Object.entries(lanes)) {
    if (laneList.length > 0) {
      intersectionAvg[iid] =
        laneList.reduce((s, l) => s + l.congestion, 0) / laneList.length;
    }
  }

  // Road segments between intersections
  const segments = [
    { from: "intersection_A", to: "intersection_B" },
    { from: "intersection_B", to: "intersection_C" },
  ];

  const isClearedPath = emergency.active && emergency.cleared_path.length > 0;

  return (
    <motion.div
      className="glass-card overflow-hidden"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.1 }}
      style={{ height: 260, borderRadius: 12 }}
    >
      <MapContainer
        center={[17.437, 78.43]}
        zoom={12}
        style={{ height: "100%", width: "100%" }}
        zoomControl={true}
        attributionControl={false}
      >
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />

        {/* Road segments */}
        {segments.map((seg) => {
          const fromCoord = INTERSECTION_META[seg.from].coords;
          const toCoord = INTERSECTION_META[seg.to].coords;
          const avgCongestion =
            ((intersectionAvg[seg.from] || 0) + (intersectionAvg[seg.to] || 0)) / 2;
          const segColor = getCongestionColor(avgCongestion);

          const isCleared =
            isClearedPath &&
            emergency.cleared_path.includes(seg.from) &&
            emergency.cleared_path.includes(seg.to);

          return (
            <Polyline
              key={`${seg.from}-${seg.to}`}
              positions={[fromCoord, toCoord]}
              pathOptions={{
                color: isCleared ? "#3B82F6" : segColor,
                weight: isCleared ? 5 : 4,
                opacity: 0.9,
                dashArray: isCleared ? "8 4" : undefined,
              }}
            />
          );
        })}

        {/* Intersection markers */}
        {Object.entries(INTERSECTION_META).map(([iid, meta]) => {
          const avg = intersectionAvg[iid] || 0;
          const phase = intersectionStates[iid]?.traffic_light_phase;
          const signalColor = getPhaseColor(phase);
          const congestionColor = getCongestionColor(avg);
          const radius = 10 + Math.min(8, avg / 15);
          return (
            <CircleMarker
              key={iid}
              center={meta.coords}
              radius={radius}
              pathOptions={{
                fillColor: signalColor,
                fillOpacity: 0.8,
                color: congestionColor,
                weight: 3,
              }}
            >
              <Popup>
                <div style={{ color: "#0B0F1C", fontFamily: "var(--font-mono)", fontSize: 12 }}>
                  <strong>{meta.name}</strong>
                  <br />
                  Signal: {(phase || "unknown").toUpperCase()}
                  <br />
                  Avg Congestion: {avg.toFixed(1)}%
                </div>
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>
    </motion.div>
  );
}
