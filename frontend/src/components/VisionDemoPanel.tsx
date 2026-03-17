"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Camera, Loader2, Upload } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

type VisionResult = {
  vehicle_count: number;
  density_percent: number;
  confidence: number;
  detector: string;
  boxes: number[][];
  filename?: string;
  timestamp?: string;
};

export default function VisionDemoPanel() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<VisionResult | null>(null);

  const boxCount = useMemo(() => result?.boxes?.length ?? 0, [result]);

  const onSelectFile = (selected: File | null) => {
    setResult(null);
    setError("");
    setFile(selected);
    if (!selected) {
      setPreviewUrl("");
      return;
    }
    setPreviewUrl(URL.createObjectURL(selected));
  };

  const runAnalysis = async () => {
    if (!file) {
      setError("Select an image first");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${API_URL}/vision/analyze`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.detail || "Vision analysis failed");
      }

      const payload = (await response.json()) as VisionResult;
      setResult(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unexpected error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      className="glass-card p-4"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: 0.2 }}
    >
      <div className="flex items-center gap-2 mb-3">
        <Camera className="w-4 h-4 text-[var(--accent-blue)]" />
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">
          Vision Demo
        </h3>
      </div>

      <label className="block mb-2">
        <span className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider">
          Traffic Image
        </span>
        <input
          type="file"
          accept="image/*"
          className="mt-1 block w-full text-xs text-[var(--text-secondary)]"
          onChange={(e) => onSelectFile(e.target.files?.[0] || null)}
        />
      </label>

      <button
        onClick={runAnalysis}
        disabled={loading || !file}
        className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border border-[var(--accent-blue)]/30 text-[var(--accent-blue)] hover:bg-[var(--accent-blue)]/10 disabled:opacity-50"
      >
        {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
        Analyze Image
      </button>

      {previewUrl && (
        <div className="mt-3 rounded-lg overflow-hidden border border-[var(--border-subtle)]">
          <img src={previewUrl} alt="Vision input" className="w-full h-28 object-cover" />
        </div>
      )}

      {error && <p className="mt-2 text-[11px] text-red-400">{error}</p>}

      {result && (
        <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
          <Stat label="Vehicles" value={`${result.vehicle_count}`} />
          <Stat label="Density" value={`${result.density_percent.toFixed(1)}%`} />
          <Stat label="Confidence" value={`${result.confidence.toFixed(1)}%`} />
          <Stat label="Boxes" value={`${boxCount}`} />
          <div className="col-span-2 rounded-md px-2 py-1 bg-white/5 text-[10px] text-[var(--text-muted)] font-mono truncate">
            detector: {result.detector}
          </div>
        </div>
      )}
    </motion.div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md px-2 py-1 bg-white/5">
      <p className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider">{label}</p>
      <p className="text-[var(--text-primary)] font-semibold">{value}</p>
    </div>
  );
}
