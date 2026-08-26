import React from 'react';
import { Radio, Gauge, Compass, Route, Clock, AlertTriangle, Cpu, Layers } from 'lucide-react';

export default function StatsPanel({
  gpsState,
  navMode,
  speedKmh,
  headingDeg,
  cardinalHeading,
  distanceTravelledMeters,
  outageDuration,
  driftErrorMeters,
  aiConfidence,
  sensorFusionStatus
}) {
  const formattedDistance = distanceTravelledMeters >= 1000
    ? `${(distanceTravelledMeters / 1000).toFixed(2)} km`
    : `${distanceTravelledMeters.toFixed(0)} m`;

  return (
    <div className="glass-panel p-4 rounded-2xl border border-cyan-500/20 shadow-xl space-y-3">
      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <h3 className="font-tech text-sm font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
          <Layers className="w-4 h-4 text-cyan-400" />
          Live Telemetry & Diagnostics Overview
        </h3>
        <span className="text-[10px] font-mono text-cyan-400">10Hz Telemetry Rate</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-9 gap-2.5">
        {/* 1. GPS Status */}
        <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
          <div className="flex items-center gap-1.5 text-slate-400 text-[10px] font-mono uppercase">
            <Radio className="w-3 h-3 text-cyan-400" />
            <span>GPS Status</span>
          </div>
          <div className={`font-tech text-xs font-bold ${
            gpsState === 'LOST' ? 'text-red-400 animate-pulse' : 'text-emerald-400'
          }`}>
            {gpsState}
          </div>
        </div>

        {/* 2. Navigation Mode */}
        <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
          <div className="flex items-center gap-1.5 text-slate-400 text-[10px] font-mono uppercase">
            <Cpu className="w-3 h-3 text-indigo-400" />
            <span>Nav Mode</span>
          </div>
          <div className="font-tech text-xs font-bold text-cyan-300 truncate" title={navMode}>
            {navMode}
          </div>
        </div>

        {/* 3. Speed */}
        <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
          <div className="flex items-center gap-1.5 text-slate-400 text-[10px] font-mono uppercase">
            <Gauge className="w-3 h-3 text-cyan-400" />
            <span>Speed</span>
          </div>
          <div className="font-tech text-sm font-bold text-white">
            {speedKmh} <span className="text-[10px] text-slate-400">km/h</span>
          </div>
        </div>

        {/* 4. Heading */}
        <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
          <div className="flex items-center gap-1.5 text-slate-400 text-[10px] font-mono uppercase">
            <Compass className="w-3 h-3 text-amber-400" />
            <span>Heading</span>
          </div>
          <div className="font-tech text-sm font-bold text-amber-300">
            {headingDeg}° {cardinalHeading}
          </div>
        </div>

        {/* 5. Distance Travelled */}
        <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
          <div className="flex items-center gap-1.5 text-slate-400 text-[10px] font-mono uppercase">
            <Route className="w-3 h-3 text-emerald-400" />
            <span>Distance</span>
          </div>
          <div className="font-tech text-sm font-bold text-emerald-300">
            {formattedDistance}
          </div>
        </div>

        {/* 6. GPS Outage Duration */}
        <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
          <div className="flex items-center gap-1.5 text-slate-400 text-[10px] font-mono uppercase">
            <Clock className="w-3 h-3 text-red-400" />
            <span>Outage Time</span>
          </div>
          <div className={`font-tech text-sm font-bold ${
            outageDuration > 0 ? 'text-red-400 animate-pulse' : 'text-slate-400'
          }`}>
            {outageDuration}s
          </div>
        </div>

        {/* 7. Position Drift Error */}
        <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
          <div className="flex items-center gap-1.5 text-slate-400 text-[10px] font-mono uppercase">
            <AlertTriangle className="w-3 h-3 text-orange-400" />
            <span>DR Error</span>
          </div>
          <div className="font-tech text-sm font-bold text-orange-400">
            {driftErrorMeters.toFixed(1)}m
          </div>
        </div>

        {/* 8. AI Confidence */}
        <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
          <div className="flex items-center gap-1.5 text-slate-400 text-[10px] font-mono uppercase">
            <Cpu className="w-3 h-3 text-emerald-400" />
            <span>AI Confidence</span>
          </div>
          <div className={`font-tech text-sm font-bold ${
            aiConfidence >= 90 ? 'text-emerald-400' : 'text-amber-400'
          }`}>
            {aiConfidence.toFixed(0)}%
          </div>
        </div>

        {/* 9. Sensor Fusion Status */}
        <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
          <div className="flex items-center gap-1.5 text-slate-400 text-[10px] font-mono uppercase">
            <Layers className="w-3 h-3 text-purple-400" />
            <span>Fusion State</span>
          </div>
          <div className="font-tech text-[11px] font-bold text-purple-300 truncate" title={sensorFusionStatus}>
            {sensorFusionStatus}
          </div>
        </div>
      </div>
    </div>
  );
}
