import React from 'react';
import { Layers, ArrowDown, Activity, Cpu, ShieldCheck, Zap } from 'lucide-react';

export default function SensorFusionPanel({ isGpsLost, speedKmh, headingDeg }) {
  const speedMs = ((speedKmh * 1000) / 3600).toFixed(2);

  return (
    <div className="glass-panel p-5 rounded-2xl border border-cyan-500/20 shadow-xl space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-cyan-950/80 border border-cyan-500/30 text-cyan-400">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-tech text-base font-bold text-slate-100 uppercase tracking-wider">
              Multi-Sensor Fusion Engine
            </h3>
            <p className="text-xs text-slate-400">Extended Kalman Filter (EKF) Noise Covariance & Weight Matrix</p>
          </div>
        </div>
        <span className={`text-xs font-mono px-3 py-1 rounded-lg border font-bold ${
          isGpsLost
            ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 animate-pulse'
            : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
        }`}>
          {isGpsLost ? 'EKF FAILOVER: IMU DEAD RECKONING' : 'EKF SYNC: GNSS + IMU FUSED'}
        </span>
      </div>

      {/* Sensor Fusion Flow Pipeline Visualization */}
      <div className="relative py-2 px-1">
        {/* Step 1: Raw Sensor Inputs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-center">
          <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
            <span className="text-[10px] font-mono text-cyan-400 block font-bold">ACCELEROMETER</span>
            <span className="text-xs font-mono text-slate-300">3-Axis Linear Accel</span>
            <div className="text-[10px] text-cyan-400/80 font-mono">Weight: {isGpsLost ? '40%' : '15%'}</div>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
            <span className="text-[10px] font-mono text-purple-400 block font-bold">GYROSCOPE</span>
            <span className="text-xs font-mono text-slate-300">Angular Velocity</span>
            <div className="text-[10px] text-purple-400/80 font-mono">Weight: {isGpsLost ? '40%' : '15%'}</div>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
            <span className="text-[10px] font-mono text-amber-400 block font-bold">MAGNETOMETER</span>
            <span className="text-xs font-mono text-slate-300">Compass Vector</span>
            <div className="text-[10px] text-amber-400/80 font-mono">Weight: {isGpsLost ? '20%' : '10%'}</div>
          </div>
          <div className={`p-2.5 rounded-xl border space-y-1 ${
            isGpsLost
              ? 'bg-red-950/20 border-red-500/30 text-red-400'
              : 'bg-blue-950/30 border-blue-500/30 text-blue-400'
          }`}>
            <span className="text-[10px] font-mono block font-bold">LAST GNSS FIX</span>
            <span className="text-xs font-mono">{isGpsLost ? 'UNAVAILABLE' : '10Hz LOCKED'}</span>
            <div className="text-[10px] font-mono">Weight: {isGpsLost ? '0%' : '60%'}</div>
          </div>
        </div>

        {/* Down Arrow Connector */}
        <div className="flex justify-center my-2 text-cyan-400 animate-bounce">
          <ArrowDown className="w-5 h-5" />
        </div>

        {/* Step 2: Extended Kalman Filter Processing Core */}
        <div className="p-3 rounded-xl bg-gradient-to-r from-slate-900 via-cyan-950/60 to-slate-900 border border-cyan-500/40 text-center space-y-2 relative overflow-hidden">
          <div className="flex items-center justify-center gap-2">
            <Cpu className="w-4 h-4 text-cyan-400 animate-spin" />
            <h4 className="font-tech text-sm font-bold text-cyan-300 uppercase tracking-widest">
              Kalman Filter & Sensor Fusion Matrix (EKF)
            </h4>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-mono text-slate-300">
            <span>Covariance Q: <strong className="text-cyan-400">1e-5</strong></span>
            <span>Measurement Noise R: <strong className="text-cyan-400">{isGpsLost ? '1e-2 (IMU)' : '1e-4 (GPS)'}</strong></span>
            <span>Update Rate: <strong className="text-emerald-400">100 Hz</strong></span>
          </div>
        </div>

        {/* Down Arrow Connector */}
        <div className="flex justify-center my-2 text-cyan-400 animate-bounce">
          <ArrowDown className="w-5 h-5" />
        </div>

        {/* Step 3: Velocity & Heading Output */}
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 text-center space-y-1">
            <span className="text-[11px] font-mono text-slate-400 uppercase block">Filtered Speed Vector</span>
            <span className="font-tech text-xl font-bold text-cyan-300">{speedKmh} km/h ({speedMs} m/s)</span>
          </div>
          <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 text-center space-y-1">
            <span className="text-[11px] font-mono text-slate-400 uppercase block">Filtered Yaw/Heading</span>
            <span className="font-tech text-xl font-bold text-amber-300">{headingDeg}°</span>
          </div>
        </div>

        {/* Down Arrow Connector */}
        <div className="flex justify-center my-2 text-cyan-400">
          <ArrowDown className="w-5 h-5" />
        </div>

        {/* Step 4: Final Output */}
        <div className="p-3 rounded-xl bg-gradient-to-r from-cyan-950 to-blue-950 border border-cyan-400/50 text-center">
          <span className="text-xs font-mono text-cyan-300 font-bold uppercase tracking-wider">
            Outputs Continuous Dead Reckoning Trajectory Coordinates
          </span>
        </div>
      </div>
    </div>
  );
}
