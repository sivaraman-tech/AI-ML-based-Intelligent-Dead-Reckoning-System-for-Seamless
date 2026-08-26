import React from 'react';
import { Shield, Radio, Activity, CheckCircle, Cpu, Network } from 'lucide-react';

export default function Header({
  gpsState,
  navMode,
  onOpenArchitectureModal
}) {
  // Determine Status Badge Colors
  const getStatusBadge = () => {
    switch (gpsState) {
      case 'AVAILABLE':
        return (
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.2)]">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
            <span className="font-tech text-sm font-bold tracking-wider uppercase">🟢 GPS AVAILABLE</span>
          </div>
        );
      case 'LOST':
        return (
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-red-950/80 border border-red-500/50 text-red-300 shadow-[0_0_20px_rgba(239,68,68,0.3)] animate-pulse">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping" />
            <span className="font-tech text-sm font-bold tracking-wider uppercase">🔴 GPS SIGNAL LOST</span>
          </div>
        );
      case 'RESTORED':
        return (
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-cyan-950/80 border border-cyan-500/40 text-cyan-300 shadow-[0_0_15px_rgba(56,189,248,0.2)]">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse" />
            <span className="font-tech text-sm font-bold tracking-wider uppercase">🟢 GPS RESTORED</span>
          </div>
        );
      default:
        return (
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-amber-950/80 border border-amber-500/40 text-amber-300">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            <span className="font-tech text-sm font-bold tracking-wider uppercase">🟠 DEAD RECKONING ACTIVE</span>
          </div>
        );
    }
  };

  return (
    <header className="glass-panel p-5 rounded-2xl border border-cyan-500/20 shadow-2xl relative overflow-hidden">
      {/* Background Ambient Glow */}
      <div className="absolute -top-24 -right-24 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-10">
        {/* Left Title & Subtitle */}
        <div className="flex items-center gap-4">
          <div className="p-3 rounded-2xl bg-gradient-to-br from-cyan-950 via-slate-900 to-blue-950 border border-cyan-400/40 text-cyan-400 shadow-[0_0_20px_rgba(56,189,248,0.2)]">
            <Shield className="w-8 h-8 animate-pulse" />
          </div>

          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono tracking-widest text-cyan-400 font-bold uppercase bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-500/30">
                SIH 2026 Problem Statement SIH26168
              </span>
            </div>
            <h1 className="font-tech text-2xl sm:text-3xl font-extrabold tracking-tight text-white uppercase drop-shadow-md">
              AI-ML Intelligent Dead Reckoning System
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 font-medium">
              Seamless Navigation Beyond GPS Coverage
            </p>
          </div>
        </div>

        {/* Right System Indicators & Architecture Modal Trigger */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Status Badge */}
          {getStatusBadge()}

          {/* Navigation Mode Badge */}
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/90 border border-slate-700 text-slate-300 text-xs font-mono">
            <Activity className="w-3.5 h-3.5 text-cyan-400" />
            <span>Mode: <strong className="text-cyan-300">{navMode}</strong></span>
          </div>

          {/* System Architecture Diagram Modal Button */}
          <button
            onClick={onOpenArchitectureModal}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-cyan-500/50 text-xs font-tech font-bold uppercase tracking-wider text-slate-200 hover:text-cyan-300 transition-all shadow-md active:scale-95"
          >
            <Network className="w-4 h-4 text-cyan-400" />
            System Architecture
          </button>
        </div>
      </div>
    </header>
  );
}
