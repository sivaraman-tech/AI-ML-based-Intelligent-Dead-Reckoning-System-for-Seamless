import React, { useState, useEffect, useRef } from 'react';
import Header from './components/Header';
import ControlPanel from './components/ControlPanel';
import MapView from './components/MapView';
import StatsPanel from './components/StatsPanel';
import SensorDashboard from './components/SensorDashboard';
import SensorFusionPanel from './components/SensorFusionPanel';
import AIEnginePanel from './components/AIEnginePanel';
import ArchitectureModal from './components/ArchitectureModal';

import {
  generateRouteWaypoints,
  calculateDistanceMeters,
  stepDeadReckoning,
  stepAICorrectedPosition,
  generateSensorTelemetry,
  getCardinalDirection
} from './utils/simulationEngine';

import { AlertCircle, CheckCircle2, Info, AlertTriangle, ShieldCheck } from 'lucide-react';

export default function App() {
  // Navigation Waypoints & State
  const [waypoints] = useState(() => generateRouteWaypoints());
  const [currentWaypointIndex, setCurrentWaypointIndex] = useState(0);

  // System Statuses
  const [isNavigating, setIsNavigating] = useState(false);
  const [gpsState, setGpsState] = useState('AVAILABLE'); // 'AVAILABLE' | 'LOST' | 'RESTORED'
  const [navMode, setNavMode] = useState('GNSS NAVIGATION');

  // Positions
  const [actualGpsPos, setActualGpsPos] = useState(waypoints[0]);
  const [drPos, setDrPos] = useState(waypoints[0]);
  const [aiPos, setAiPos] = useState(waypoints[0]);

  // Trajectory Histories for Map Polylines
  const [routeHistory, setRouteHistory] = useState([[waypoints[0].lat, waypoints[0].lng]]);
  const [drHistory, setDrHistory] = useState([[waypoints[0].lat, waypoints[0].lng]]);
  const [aiHistory, setAiHistory] = useState([[waypoints[0].lat, waypoints[0].lng]]);

  // Live Metrics
  const [speedKmh, setSpeedKmh] = useState(55);
  const [headingDeg, setHeadingDeg] = useState(42);
  const [distanceTravelledMeters, setDistanceTravelledMeters] = useState(0);
  const [outageDuration, setOutageDuration] = useState(0);
  const [driftErrorMeters, setDriftErrorMeters] = useState(0);
  const [aiErrorMeters, setAiErrorMeters] = useState(0);
  const [aiConfidence, setAiConfidence] = useState(99.4);
  const [sensorFusionStatus, setSensorFusionStatus] = useState('EKF ACTIVE - GNSS SYNC');

  // Sensors Stream
  const [sensorData, setSensorData] = useState(() => generateSensorTelemetry(55, false, false));

  // Controls & Modals
  const [autoPan, setAutoPan] = useState(true);
  const [isArchitectureModalOpen, setIsArchitectureModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  // References for smooth animation loop
  const navIntervalRef = useRef(null);

  // Toast Auto-Dismiss
  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  // Simulation Tick Loop (Every 250ms)
  useEffect(() => {
    if (!isNavigating) {
      if (navIntervalRef.current) clearInterval(navIntervalRef.current);
      return;
    }

    navIntervalRef.current = setInterval(() => {
      setCurrentWaypointIndex((prevIdx) => {
        const nextIdx = (prevIdx + 1) % waypoints.length;
        const targetPoint = waypoints[nextIdx];
        const prevPoint = waypoints[prevIdx];

        // Speed modulation with noise
        const currentSpeed = 50 + Math.sin(nextIdx / 5) * 8 + (Math.random() - 0.5) * 2;
        setSpeedKmh(Math.round(currentSpeed));

        // Heading calculation
        const deltaLat = targetPoint.lat - prevPoint.lat;
        const deltaLng = targetPoint.lng - prevPoint.lng;
        const computedHeading = Math.round((Math.atan2(deltaLng, deltaLat) * (180 / Math.PI) + 360) % 360);
        setHeadingDeg(computedHeading);

        // Update Actual GPS Position
        const newGpsPos = { lat: targetPoint.lat, lng: targetPoint.lng };
        setActualGpsPos(newGpsPos);

        // Calculate distance step
        const stepDist = calculateDistanceMeters(prevPoint.lat, prevPoint.lng, targetPoint.lat, targetPoint.lng);
        setDistanceTravelledMeters((prevDist) => prevDist + stepDist);

        // Update Sensor Telemetry
        setSensorData(generateSensorTelemetry(currentSpeed, gpsState === 'LOST', true));

        // Auto-detect Tunnel Entrance during continuous navigation if GNSS is active
        if (targetPoint.isTunnelZone && gpsState === 'AVAILABLE') {
          setGpsState('LOST');
          setNavMode('AI DEAD RECKONING ACTIVE');
          setSensorFusionStatus('EKF FAILOVER - IMU ONLY');
          setToastMessage({
            type: 'warning',
            title: 'AUTOMATIC TUNNEL FAILOVER ENGAGED',
            desc: 'Entering GNSS Denied Zone! Failover to IMU Dead Reckoning & AI Correction.'
          });
        }

        // Auto-detect Tunnel Exit
        if (!targetPoint.isTunnelZone && gpsState === 'LOST' && prevPoint.isTunnelZone) {
          setGpsState('RESTORED');
          setNavMode('POSITION CORRECTION APPLIED');
          setSensorFusionStatus('EKF RE-CALIBRATING - GNSS RESTORED');
          setToastMessage({
            type: 'success',
            title: 'GNSS RESTORED ON TUNNEL EXIT',
            desc: 'GNSS signal acquired! Smooth extended Kalman position correction applied.'
          });
        }

        // POSITION CALCULATION ACCORDING TO GPS STATE
        let newDrPos;
        let newAiPos;

        if (gpsState === 'AVAILABLE') {
          // Standard GNSS Navigation
          newDrPos = { ...newGpsPos };
          newAiPos = { ...newGpsPos };
          setOutageDuration(0);
          setDriftErrorMeters(0);
          setAiErrorMeters(0);
          setAiConfidence(99.4 + (Math.random() - 0.5) * 0.4);
        } else if (gpsState === 'LOST') {
          // Outage Active - Dead Reckoning Integration
          setOutageDuration((prevSec) => prevSec + 1);

          // DR position steps with cumulative sensor drift noise
          setDrPos((prevDr) => {
            newDrPos = stepDeadReckoning(prevDr, currentSpeed, computedHeading, 0.25, 1.2);
            return newDrPos;
          });

          // Calculate Drift Error in meters between Actual GPS and DR Position
          const driftMeters = calculateDistanceMeters(newGpsPos.lat, newGpsPos.lng, newDrPos?.lat || newGpsPos.lat, newDrPos?.lng || newGpsPos.lng);
          setDriftErrorMeters(driftMeters);

          // AI Neural Drift Predictor calculates corrected position
          newAiPos = stepAICorrectedPosition(newGpsPos, newDrPos || newGpsPos, outageDuration + 1);
          setAiPos(newAiPos);

          const aiDistErr = calculateDistanceMeters(newGpsPos.lat, newGpsPos.lng, newAiPos.lat, newAiPos.lng);
          setAiErrorMeters(aiDistErr);

          // Confidence decays during outage, stays higher with AI correction
          setAiConfidence((prevConf) => Math.max(82, prevConf - 0.25));
        } else if (gpsState === 'RESTORED') {
          // Position Correction Applied - Smoothly converge DR and AI back to Actual GPS
          newDrPos = {
            lat: newGpsPos.lat * 0.4 + drPos.lat * 0.6,
            lng: newGpsPos.lng * 0.4 + drPos.lng * 0.6
          };
          newAiPos = { ...newGpsPos };

          setDrPos(newDrPos);
          setAiPos(newAiPos);

          const driftMeters = calculateDistanceMeters(newGpsPos.lat, newGpsPos.lng, newDrPos.lat, newDrPos.lng);
          setDriftErrorMeters(driftMeters);
          setAiErrorMeters(0.2);

          setAiConfidence((prevConf) => Math.min(99.2, prevConf + 3.0));

          if (driftMeters < 0.8) {
            setGpsState('AVAILABLE');
            setNavMode('GNSS NAVIGATION');
            setSensorFusionStatus('EKF ACTIVE - GNSS SYNC');
          }
        }

        // Append Trajectories to Histories
        setRouteHistory((prev) => [...prev.slice(-150), [newGpsPos.lat, newGpsPos.lng]]);
        if (newDrPos) setDrHistory((prev) => [...prev.slice(-150), [newDrPos.lat, newDrPos.lng]]);
        if (newAiPos) setAiHistory((prev) => [...prev.slice(-150), [newAiPos.lat, newAiPos.lng]]);

        return nextIdx;
      });
    }, 250);

    return () => clearInterval(navIntervalRef.current);
  }, [isNavigating, gpsState, waypoints, outageDuration, drPos]);

  // Action Handlers
  const handleStartNav = () => {
    setIsNavigating(true);
    setToastMessage({
      type: 'info',
      title: 'NAVIGATION STARTED',
      desc: 'Vehicle telemetry stream active. GNSS lock established.'
    });
  };

  const handleSimulateGpsLoss = () => {
    setGpsState('LOST');
    setNavMode('AI DEAD RECKONING ACTIVE');
    setSensorFusionStatus('EKF FAILOVER - IMU ONLY');
    setToastMessage({
      type: 'warning',
      title: 'SIMULATED GNSS BLACKOUT',
      desc: 'GPS lost! Switching to Smartphone IMU Sensor Fusion & AI Drift Correction.'
    });
  };

  const handleRestoreGps = () => {
    setGpsState('RESTORED');
    setNavMode('POSITION CORRECTION APPLIED');
    setSensorFusionStatus('EKF RE-CALIBRATING - GNSS RESTORED');
    setToastMessage({
      type: 'success',
      title: 'POSITION CORRECTION APPLIED',
      desc: 'GNSS signal restored. Converging estimated position to true GNSS coordinates.'
    });
  };

  const handleResetSim = () => {
    setIsNavigating(false);
    setGpsState('AVAILABLE');
    setNavMode('GNSS NAVIGATION');
    setCurrentWaypointIndex(0);
    setActualGpsPos(waypoints[0]);
    setDrPos(waypoints[0]);
    setAiPos(waypoints[0]);
    setRouteHistory([[waypoints[0].lat, waypoints[0].lng]]);
    setDrHistory([[waypoints[0].lat, waypoints[0].lng]]);
    setAiHistory([[waypoints[0].lat, waypoints[0].lng]]);
    setDistanceTravelledMeters(0);
    setOutageDuration(0);
    setDriftErrorMeters(0);
    setAiErrorMeters(0);
    setAiConfidence(99.4);
    setSensorFusionStatus('EKF ACTIVE - GNSS SYNC');
    setToastMessage({
      type: 'info',
      title: 'SIMULATION RESET',
      desc: 'System reset to starting position.'
    });
  };

  return (
    <div className="min-h-screen bg-[#070b14] bg-cyber-grid text-slate-100 p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1700px] mx-auto pb-16">
      {/* Toast Notification Alert Overlay */}
      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[9999] max-w-md w-[90%] animate-bounce">
          <div className={`p-4 rounded-2xl border shadow-2xl backdrop-blur-xl flex items-start gap-3 ${
            toastMessage.type === 'warning'
              ? 'glass-panel-glow-amber text-amber-200'
              : toastMessage.type === 'success'
              ? 'glass-panel-glow-green text-emerald-200'
              : 'glass-panel-glow-cyan text-cyan-200'
          }`}>
            {toastMessage.type === 'warning' && <AlertTriangle className="w-6 h-6 text-amber-400 shrink-0" />}
            {toastMessage.type === 'success' && <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />}
            {toastMessage.type === 'info' && <ShieldCheck className="w-6 h-6 text-cyan-400 shrink-0" />}
            <div className="space-y-0.5">
              <h4 className="font-tech text-sm font-bold tracking-wider uppercase">
                {toastMessage.title}
              </h4>
              <p className="text-xs text-slate-300">
                {toastMessage.desc}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 1. Dashboard Header */}
      <Header
        gpsState={gpsState}
        navMode={navMode}
        onOpenArchitectureModal={() => setIsArchitectureModalOpen(true)}
      />

      {/* 2. Interactive Navigation Control Panel */}
      <ControlPanel
        isNavigating={isNavigating}
        gpsState={gpsState}
        onStartNav={handleStartNav}
        onSimulateGpsLoss={handleSimulateGpsLoss}
        onRestoreGps={handleRestoreGps}
        onResetSim={handleResetSim}
        setToastMessage={setToastMessage}
      />

      {/* 3. Main Screen Grid Layout (Map + Live Telemetry Panels) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Tactical Leaflet Map (7 Cols) */}
        <div className="lg:col-span-7 space-y-6">
          <MapView
            gpsPos={actualGpsPos}
            drPos={drPos}
            aiPos={aiPos}
            gpsState={gpsState}
            routeHistory={routeHistory}
            drHistory={drHistory}
            aiHistory={aiHistory}
            driftErrorMeters={driftErrorMeters}
            aiErrorMeters={aiErrorMeters}
            outageDuration={outageDuration}
            autoPan={autoPan}
            setAutoPan={setAutoPan}
          />

          {/* Quick Telemetry & Diagnostics Overview Bar */}
          <StatsPanel
            gpsState={gpsState}
            navMode={navMode}
            speedKmh={speedKmh}
            headingDeg={headingDeg}
            cardinalHeading={getCardinalDirection(headingDeg)}
            distanceTravelledMeters={distanceTravelledMeters}
            outageDuration={outageDuration}
            driftErrorMeters={driftErrorMeters}
            aiConfidence={aiConfidence}
            sensorFusionStatus={sensorFusionStatus}
          />
        </div>

        {/* Right Column: AI Engine & Multi-Sensor Fusion (5 Cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* AI Trajectory Correction Engine Panel */}
          <AIEnginePanel
            driftErrorMeters={driftErrorMeters}
            aiErrorMeters={aiErrorMeters}
            aiConfidence={aiConfidence}
            isGpsLost={gpsState === 'LOST'}
            gpsState={gpsState}
            outageDuration={outageDuration}
          />

          {/* Multi-Sensor Fusion Engine Panel */}
          <SensorFusionPanel
            isGpsLost={gpsState === 'LOST'}
            speedKmh={speedKmh}
            headingDeg={headingDeg}
          />
        </div>
      </div>

      {/* 4. Live Sensor Telemetry Dashboard Cards */}
      <SensorDashboard
        sensorData={sensorData}
        isGpsLost={gpsState === 'LOST'}
      />

      {/* 5. System Architecture Flowchart Modal */}
      <ArchitectureModal
        isOpen={isArchitectureModalOpen}
        onClose={() => setIsArchitectureModalOpen(false)}
      />
    </div>
  );
}
