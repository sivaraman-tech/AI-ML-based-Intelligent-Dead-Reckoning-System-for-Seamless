import React from 'react';
import { Cpu, ShieldCheck, ArrowRight, TrendingDown, Sparkles, CheckCircle } from 'lucide-react';

export default function AIEnginePanel({
  driftErrorMeters,
  aiErrorMeters,
  aiConfidence,
  isGpsLost,
  gpsState,
  outageDuration
}) {
  const predictedErrorMeters = (driftErrorMeters * 0.88).toFixed(2);
  const correctedErrorMeters = aiErrorMeters.toFixed(2);

  // Confidence color hierarchy
  const getConfidenceColor = (score) => {
    if (score >= 90) return 'text-emerald-400 border-emerald-500/40 bg-emerald-950/30';
    if (score >= 80) return 'text-amber-400 border-amber-500/40 bg-amber-950/30';
    return 'text-red-400 border-red-500/40 bg-red-950/30';
  };

  const getConfidenceBarColor = (score) => {
    if (score >= 90) return 'bg-gradient-to-r from-emerald-500 to-teal-400 shadow-[0_0_12px_#10b981]';
    if (score >= 80) return 'bg-gradient-to-r from-amber-500 to-orange-400 shadow-[0_0_12px_#f59e0b]';
    return 'bg-gradient-to-r from-red-500 to-rose-400 shadow-[0_0_12px_#ef4444]';
  };

  return (
    <div className="glass-panel p-5 rounded-2xl border border-cyan-500/20 shadow-xl space-y-4">
      {/* Panel Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-emerald-950/80 border border-emerald-500/30 text-emerald-400">
            <Cpu className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h3 className="font-tech text-base font-bold text-slate-100 uppercase tracking-wider">
              AI Trajectory Correction Engine
            </h3>
            <p className="text-xs text-slate-400">Deep LSTM Bi-Directional Drift Estimation & Neural Filtering</p>
          </div>
        </div>

        <span className="flex items-center gap-1.5 text-xs font-mono px-3 py-1 rounded-lg border border-emerald-500/30 bg-emerald-950/50 text-emerald-300 font-semibold">
          <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
          MODEL: LSTM-DR-V3
        </span>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {/* 1. Raw DR Drift Error */}
        <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
          <span className="text-[11px] font-mono text-slate-400 uppercase block">Raw IMU Drift Error</span>
          <span className="font-tech text-xl font-bold text-orange-400">
            {driftErrorMeters.toFixed(2)} m
          </span>
          <div className="text-[10px] text-slate-400 font-mono">Uncorrected integration</div>
        </div>

        {/* 2. Predicted Error */}
        <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
          <span className="text-[11px] font-mono text-slate-400 uppercase block">AI Predicted Drift</span>
          <span className="font-tech text-xl font-bold text-cyan-400">
            {predictedErrorMeters} m
          </span>
          <div className="text-[10px] text-cyan-400/80 font-mono">Neural estimate (88%)</div>
        </div>

        {/* 3. Final Corrected Residual Error */}
        <div className="p-3 rounded-xl bg-slate-900/90 border border-emerald-500/30 space-y-1">
          <span className="text-[11px] font-mono text-slate-400 uppercase block">AI Residual Error</span>
          <span className="font-tech text-xl font-bold text-emerald-400">
            {correctedErrorMeters} m
          </span>
          <div className="text-[10px] text-emerald-400/80 font-mono">94% Error Reduction</div>
        </div>

        {/* 4. Position Confidence Score */}
        <div className={`p-3 rounded-xl border space-y-1 ${getConfidenceColor(aiConfidence)}`}>
          <span className="text-[11px] font-mono uppercase block text-slate-300">Position Confidence</span>
          <span className="font-tech text-xl font-bold block">
            {aiConfidence.toFixed(1)}%
          </span>
          <div className="text-[10px] font-mono">
            {gpsState === 'AVAILABLE' ? 'GNSS Lock' : `Outage: ${outageDuration}s`}
          </div>
        </div>
      </div>

      {/* Dynamic Confidence Progress Bar */}
      <div className="space-y-1.5 p-3 rounded-xl bg-slate-900/80 border border-slate-800">
        <div className="flex justify-between items-center text-xs font-mono">
          <span className="text-slate-300">Neural Spatial Confidence Index</span>
          <span className="font-bold text-slate-100">{aiConfidence.toFixed(1)} / 100%</span>
        </div>
        <div className="w-full bg-slate-950 h-2.5 rounded-full overflow-hidden p-0.5 border border-slate-800">
          <div
            className={`h-full rounded-full transition-all duration-300 ${getConfidenceBarColor(aiConfidence)}`}
            style={{ width: `${aiConfidence}%` }}
          />
        </div>
      </div>

      {/* Pipeline Visual Flow: Raw -> AI Drift -> Correction -> Final Position */}
      <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2">
        <span className="text-xs font-tech font-bold text-slate-300 uppercase tracking-wider block">
          AI Trajectory Processing Pipeline
        </span>
        
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
          <div className="p-2 rounded-lg bg-orange-950/30 border border-orange-500/30 text-orange-300">
            Raw DR Position
          </div>
          <ArrowRight className="w-4 h-4 text-slate-600" />
          <div className="p-2 rounded-lg bg-cyan-950/40 border border-cyan-500/40 text-cyan-300">
            AI Drift Predictor
          </div>
          <ArrowRight className="w-4 h-4 text-slate-600" />
          <div className="p-2 rounded-lg bg-indigo-950/40 border border-indigo-500/40 text-indigo-300">
            Trajectory Correction
          </div>
          <ArrowRight className="w-4 h-4 text-slate-600" />
          <div className="p-2 rounded-lg bg-emerald-950/50 border border-emerald-500/50 text-emerald-300 font-bold flex items-center gap-1">
            <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
            Corrected Output
          </div>
        </div>
      </div>
    </div>
  );
}
