"use client";

import dynamic from "next/dynamic";
import { useWebSocket } from "@/hooks/useWebSocket";
import Header from "@/components/Header";
import Sidebar from "@/components/Sidebar";
import SimulationView from "@/components/SimulationView";
import PredictionChart from "@/components/PredictionChart";
import ConfidenceGauge from "@/components/ConfidenceGauge";
import EmergencyBanner from "@/components/EmergencyBanner";
import ExplainabilityPanel from "@/components/ExplainabilityPanel";
import WhatIfPanel from "@/components/WhatIfPanel";
import DecisionLog from "@/components/DecisionLog";
import MetricsCarousel from "@/components/MetricsCarousel";
import WaitTimeChart from "@/components/WaitTimeChart";
import ThroughputGauge from "@/components/ThroughputGauge";
import VisionDemoPanel from "@/components/VisionDemoPanel";
import { useTrafficStore } from "@/hooks/useTrafficStore";

const CongestionHeatmap = dynamic(
  () => import("@/components/CongestionHeatmap"),
  { ssr: false },
);

export default function DashboardPage() {
  const { sendCommand } = useWebSocket();
  const activeView = useTrafficStore((s) => s.activeView);
  const lanes = useTrafficStore((s) => s.lanes);
  const emergency = useTrafficStore((s) => s.emergency);

  const degradedCount = Object.values(lanes)
    .flat()
    .filter((lane) => lane.is_degraded).length;

  const renderCenter = () => {
    if (activeView === "map") {
      return (
        <div className="flex-1 min-h-0 overflow-y-auto pr-1">
          <CongestionHeatmap />
        </div>
      );
    }

    if (activeView === "analytics") {
      return (
        <div className="flex-1 flex flex-col gap-2 min-w-0 overflow-y-auto pr-1">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
            <PredictionChart />
            <WaitTimeChart />
          </div>
          <MetricsCarousel />
        </div>
      );
    }

    if (activeView === "explain") {
      return (
        <div className="flex-1 flex flex-col gap-2 min-w-0 overflow-y-auto pr-1">
          <SimulationView />
          <ExplainabilityPanel />
        </div>
      );
    }

    if (activeView === "history") {
      return (
        <div className="flex-1 flex flex-col gap-2 min-w-0 overflow-y-auto pr-1">
          <PredictionChart />
          <WaitTimeChart />
          <DecisionLog />
        </div>
      );
    }

    if (activeView === "alerts") {
      return (
        <div className="flex-1 flex flex-col gap-2 min-w-0 overflow-y-auto pr-1">
          <div className="glass-card p-4">
            <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-2">Alert Overview</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
              <div className="rounded-md px-3 py-2 bg-white/5">
                <p className="text-[var(--text-muted)] uppercase tracking-wider text-[10px]">Emergency</p>
                <p className="text-[var(--text-primary)] font-semibold">
                  {emergency.active ? "Active" : "Clear"}
                </p>
              </div>
              <div className="rounded-md px-3 py-2 bg-white/5">
                <p className="text-[var(--text-muted)] uppercase tracking-wider text-[10px]">Reduced Capacity Lanes</p>
                <p className="text-[var(--text-primary)] font-semibold">{degradedCount}</p>
              </div>
            </div>
          </div>
          <SimulationView />
        </div>
      );
    }

    return (
      <>
        <div className="flex-1 flex flex-col gap-2 min-w-0 overflow-y-auto pr-1">
          <SimulationView />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
            <PredictionChart />
            <WaitTimeChart />
          </div>
          <CongestionHeatmap />
        </div>
        <div className="w-[280px] shrink-0 hidden lg:flex flex-col gap-2 overflow-y-auto">
          <ConfidenceGauge />
          <ThroughputGauge />
          <VisionDemoPanel />
          <WhatIfPanel sendCommand={sendCommand} />
          <ExplainabilityPanel />
        </div>
      </>
    );
  };

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      {/* Header */}
      <div className="shrink-0 p-2 pb-0">
        <Header />
      </div>

      {/* Emergency Banner */}
      <div className="shrink-0 px-2 pt-2">
        <EmergencyBanner />
      </div>

      {/* Main Content */}
      <div className="flex flex-1 min-h-0 p-2 gap-2">
        {/* Sidebar */}
        <div className="shrink-0 hidden md:block">
          <Sidebar />
        </div>

        {/* Center + Right panels */}
        <div className="flex-1 flex flex-col gap-2 min-w-0">
          {/* Top section: Simulation + Right column */}
          <div className="flex-1 flex gap-2 min-h-0 overflow-hidden">
            {renderCenter()}
          </div>

          {/* Bottom: Metrics carousel */}
          {activeView !== "analytics" && activeView !== "history" && (
            <div className="shrink-0">
              <MetricsCarousel />
            </div>
          )}
        </div>
      </div>

      {/* Footer: Decision log */}
      {activeView !== "history" && (
        <div className="shrink-0 p-2 pt-0 h-[160px]">
          <DecisionLog />
        </div>
      )}
    </div>
  );
}
