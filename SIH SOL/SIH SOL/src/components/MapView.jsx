import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, Polygon, Circle, useMap } from 'react-leaflet';
import L from 'leaflet';
import { TUNNEL_POLYGON, TUNNEL_ENTRANCE, TUNNEL_EXIT } from '../utils/simulationEngine';
import { Compass, Layers, ShieldAlert, Navigation } from 'lucide-react';

// Custom Leaflet Markers using HTML DivIcons
const createCustomIcon = (className, label) => {
  return L.divIcon({
    className: 'custom-leaflet-marker-wrapper',
    html: `<div class="${className}" title="${label}"></div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    popupAnchor: [0, -12]
  });
};

const gpsIcon = createCustomIcon('custom-gps-marker', 'Actual GPS Position');
const drIcon = createCustomIcon('custom-dr-marker', 'Dead Reckoning Estimated Position');
const aiIcon = createCustomIcon('custom-ai-marker', 'AI-Corrected Position');

// Map Controller Component for smooth camera pan following user
const MapController = ({ center, autoPan }) => {
  const map = useMap();
  useEffect(() => {
    if (autoPan && center && center.lat && center.lng) {
      map.panTo([center.lat, center.lng], { animate: true, duration: 0.8 });
    }
  }, [center, autoPan, map]);
  return null;
};

export default function MapView({
  gpsPos,
  drPos,
  aiPos,
  gpsState,
  routeHistory,
  drHistory,
  aiHistory,
  driftErrorMeters,
  aiErrorMeters,
  outageDuration,
  autoPan,
  setAutoPan
}) {
  const mapCenter = [gpsPos.lat, gpsPos.lng];

  return (
    <div className="relative w-full h-[520px] rounded-2xl overflow-hidden glass-panel border border-cyan-500/20 shadow-2xl">
      {/* Map Header Overlay Bar */}
      <div className="absolute top-4 left-4 right-4 z-[1000] flex flex-wrap items-center justify-between gap-3 bg-slate-950/80 backdrop-blur-md p-3 rounded-xl border border-slate-700/60 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-cyan-950/80 border border-cyan-500/30 text-cyan-400">
            <Navigation className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h3 className="font-tech text-base font-bold tracking-wider text-slate-100 uppercase flex items-center gap-2">
              Tactical Spatial Positioning Map
              {gpsState === 'LOST' && (
                <span className="text-xs px-2 py-0.5 rounded bg-red-500/20 text-red-400 border border-red-500/40 animate-pulse font-mono">
                  GNSS DENIED ZONE
                </span>
              )}
            </h3>
            <p className="text-xs text-slate-400">Real-time GNSS vs IMU Dead Reckoning vs AI Neural Trajectory</p>
          </div>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 text-xs font-medium bg-slate-900/90 px-3 py-1.5 rounded-lg border border-slate-800">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-blue-500 shadow-[0_0_8px_#3b82f6]"></span>
            <span className="text-blue-300">Actual GPS</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-orange-500 shadow-[0_0_8px_#f97316]"></span>
            <span className="text-orange-300">Raw DR (Drift)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981]"></span>
            <span className="text-emerald-300">AI Corrected</span>
          </div>
        </div>
      </div>

      {/* Map Control Toggle Floating Bar */}
      <div className="absolute bottom-4 right-4 z-[1000] flex flex-col gap-2">
        <button
          onClick={() => setAutoPan(!autoPan)}
          className={`flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl border backdrop-blur-md transition-all shadow-lg ${
            autoPan
              ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300 shadow-[0_0_15px_rgba(56,189,248,0.2)]'
              : 'bg-slate-900/80 border-slate-700 text-slate-400 hover:text-slate-200'
          }`}
        >
          <Compass className={`w-4 h-4 ${autoPan ? 'animate-spin' : ''}`} />
          {autoPan ? 'Auto-Lock Vehicle' : 'Free Camera'}
        </button>
      </div>

      {/* OpenStreetMap Leaflet Container */}
      <MapContainer
        center={mapCenter}
        zoom={16}
        scrollWheelZoom={true}
        zoomControl={false}
        className="w-full h-full dark-map-tiles"
      >
        <MapController center={gpsState === 'LOST' ? aiPos : gpsPos} autoPan={autoPan} />
        
        {/* CartoDB Dark Matter Tile Layer */}
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          maxZoom={19}
        />

        {/* Tunnel Polygon Overlay */}
        <Polygon
          positions={TUNNEL_POLYGON}
          pathOptions={{
            color: '#ef4444',
            fillColor: '#b91c1c',
            fillOpacity: 0.35,
            weight: 2,
            dashArray: '6, 8'
          }}
        >
          <Popup>
            <div className="p-2 text-slate-900">
              <strong className="text-red-700 flex items-center gap-1 font-bold">
                <ShieldAlert className="w-4 h-4 inline" /> GNSS DENIED TUNNEL
              </strong>
              <p className="text-xs mt-1 text-slate-700">Length: ~500m | Reinforced concrete structure blocks satellite signals.</p>
            </div>
          </Popup>
        </Polygon>

        {/* Polylines for Trajectories */}
        {/* 1. Actual GPS Path (Blue) */}
        {routeHistory.length > 1 && (
          <Polyline
            positions={routeHistory}
            pathOptions={{ color: '#3b82f6', weight: 4, opacity: 0.8 }}
          />
        )}

        {/* 2. Raw Dead Reckoning Path (Orange Dashed) */}
        {drHistory.length > 1 && (
          <Polyline
            positions={drHistory}
            pathOptions={{ color: '#f97316', weight: 3, opacity: 0.9, dashArray: '5, 8' }}
          />
        )}

        {/* 3. AI Corrected Path (Green Solid Glowing) */}
        {aiHistory.length > 1 && (
          <Polyline
            positions={aiHistory}
            pathOptions={{ color: '#10b981', weight: 4, opacity: 0.95 }}
          />
        )}

        {/* Uncertainty Radius Circle around DR Position when GPS is Lost */}
        {gpsState === 'LOST' && drPos && (
          <Circle
            center={[drPos.lat, drPos.lng]}
            radius={Math.max(5, driftErrorMeters * 0.9)}
            pathOptions={{
              color: '#f97316',
              fillColor: '#f97316',
              fillOpacity: 0.15,
              weight: 1.5,
              dashArray: '4, 4'
            }}
          />
        )}

        {/* Actual GPS Marker */}
        {gpsPos && (
          <Marker position={[gpsPos.lat, gpsPos.lng]} icon={gpsIcon}>
            <Popup>
              <div className="p-1 font-sans text-slate-900">
                <strong className="text-blue-600 block font-tech text-sm uppercase">🔵 Actual GNSS Position</strong>
                <div className="text-xs mt-1 space-y-0.5 font-mono">
                  <div>Lat: {gpsPos.lat.toFixed(6)}</div>
                  <div>Lng: {gpsPos.lng.toFixed(6)}</div>
                  <div className="text-emerald-600 font-semibold">Signal Status: {gpsState}</div>
                </div>
              </div>
            </Popup>
          </Marker>
        )}

        {/* Dead Reckoning Marker (shown continuously or during outage) */}
        {drPos && (
          <Marker position={[drPos.lat, drPos.lng]} icon={drIcon}>
            <Popup>
              <div className="p-1 font-sans text-slate-900">
                <strong className="text-orange-600 block font-tech text-sm uppercase">🟠 IMU Dead Reckoning</strong>
                <div className="text-xs mt-1 space-y-0.5 font-mono">
                  <div>Lat: {drPos.lat.toFixed(6)}</div>
                  <div>Lng: {drPos.lng.toFixed(6)}</div>
                  <div className="text-red-600 font-bold">Accumulated Drift: {driftErrorMeters.toFixed(2)} meters</div>
                </div>
              </div>
            </Popup>
          </Marker>
        )}

        {/* AI-Corrected Position Marker */}
        {aiPos && (
          <Marker position={[aiPos.lat, aiPos.lng]} icon={aiIcon}>
            <Popup>
              <div className="p-1 font-sans text-slate-900">
                <strong className="text-emerald-600 block font-tech text-sm uppercase">🟢 AI Trajectory Model</strong>
                <div className="text-xs mt-1 space-y-0.5 font-mono">
                  <div>Lat: {aiPos.lat.toFixed(6)}</div>
                  <div>Lng: {aiPos.lng.toFixed(6)}</div>
                  <div className="text-emerald-700 font-bold">Residual Error: {aiErrorMeters.toFixed(2)} meters</div>
                  <div className="text-cyan-700 font-semibold">LSTM Model Engaged</div>
                </div>
              </div>
            </Popup>
          </Marker>
        )}
      </MapContainer>
    </div>
  );
}
