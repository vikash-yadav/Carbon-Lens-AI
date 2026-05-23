import React, { useMemo } from 'react';
import { useSocket } from '../context/SocketContext';
import { Radio, AlertTriangle } from 'lucide-react';

export const StadiumMap: React.FC = () => {
  const { gates, volunteers, incidents, status } = useSocket();

  // Convert GPS coordinates near center of stadium to SVG scale (500x500)
  // Center point: Lat 28.5925, Lng 77.2685
  const centerLat = 28.5925;
  const centerLng = 77.2685;
  const scale = 140000; // zoom factor for GPS scaling

  const convertGpsToSvg = (lat: number, lng: number) => {
    const x = 250 + (lng - centerLng) * scale;
    const y = 250 - (lat - centerLat) * scale; // invert Y since SVG goes downwards
    return { x, y };
  };

  // Map 8 Gates radially around the stadium bowl
  const gateAngles: Record<string, number> = {
    gate_a: 90,   // North
    gate_b: 45,   // North-East
    gate_c: 0,    // East
    gate_d: 315,  // South-East
    gate_e: 270,  // South
    gate_f: 225,  // South-West
    gate_g: 180,  // West
    gate_h: 135,  // North-West
  };

  const gateCoordinates = useMemo(() => {
    const coords: Record<string, { x: number; y: number }> = {};
    const radius = 160; // stadium boundary radius
    Object.entries(gateAngles).forEach(([id, angle]) => {
      const radians = (angle * Math.PI) / 180;
      coords[id] = {
        x: 250 + radius * Math.cos(radians),
        y: 250 - radius * Math.sin(radians)
      };
    });
    return coords;
  }, []);

  // Determine gate density colors
  const getDensityColor = (density: number, statusStr: string) => {
    if (statusStr === 'LOCKED') return '#ef4444'; // Red
    if (statusStr === 'CLOSED') return '#64748b'; // Slate gray
    if (statusStr === 'REROUTED') return '#f59e0b'; // Amber yellow
    if (density < 0.3) return '#10b981'; // Green
    if (density < 0.6) return '#38bdf8'; // Light Blue
    if (density < 0.85) return '#f59e0b'; // Amber
    return '#ef4444'; // Red
  };

  return (
    <div className="relative glass-panel rounded-2xl p-6 overflow-hidden h-[580px] flex flex-col justify-between">
      {/* Header bar */}
      <div className="flex justify-between items-center z-10">
        <div>
          <h3 className="text-lg font-bold text-white tracking-wide">Stadium Live Digital Twin</h3>
          <p className="text-xs text-slate-400">Real-time geospatial layout & flow telemetry</p>
        </div>
        <div className="flex gap-2">
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-xs text-blue-400">
            <Radio className="w-3.5 h-3.5 animate-pulse" /> Live Telemetry
          </span>
          {status.system_status === 'EVACUATION' && (
            <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-500/20 border border-red-500/40 text-xs text-red-400 animate-bounce">
              <AlertTriangle className="w-3.5 h-3.5" /> Evacuation Active
            </span>
          )}
        </div>
      </div>

      {/* SVG Canvas Map */}
      <div className="flex-1 flex justify-center items-center relative my-4">
        <svg viewBox="0 0 500 500" className="w-[450px] h-[450px] drop-shadow-[0_0_25px_rgba(30,41,59,0.5)]">
          {/* Grids and circles */}
          <circle cx="250" cy="250" r="230" fill="none" stroke="rgba(255, 255, 255, 0.03)" strokeWidth="1.5" />
          <circle cx="250" cy="250" r="200" fill="none" stroke="rgba(56, 189, 248, 0.05)" strokeWidth="1" strokeDasharray="5,5" />
          <circle cx="250" cy="250" r="160" fill="none" stroke="rgba(255, 255, 255, 0.06)" strokeWidth="2" />
          
          {/* Inner Stadium Bowl */}
          <circle cx="250" cy="250" r="120" fill="rgba(15, 23, 42, 0.5)" stroke="rgba(255, 255, 255, 0.1)" strokeWidth="1" />
          <ellipse cx="250" cy="250" rx="35" ry="50" fill="rgba(16, 185, 129, 0.1)" stroke="rgba(16, 185, 129, 0.3)" strokeWidth="1.5" transform="rotate(45 250 250)" />
          
          {/* Evacuation Routing arrows (if active) */}
          {status.system_status === 'EVACUATION' && (
            <g opacity="0.8">
              {/* Route from Gate A (North) to Gate B (North East) */}
              <path d="M 250 80 Q 280 80 340 120" fill="none" stroke="#10b981" strokeWidth="3" strokeDasharray="6,4" className="animate-pulse" markerEnd="url(#arrow)" />
              {/* Route from Gate C (East) to Gate D (South East) */}
              <path d="M 400 250 Q 400 290 350 350" fill="none" stroke="#10b981" strokeWidth="3" strokeDasharray="6,4" className="animate-pulse" />
              {/* Route from Gate G (West) to Gate H (North West) */}
              <path d="M 90 250 Q 90 190 145 130" fill="none" stroke="#10b981" strokeWidth="3" strokeDasharray="6,4" className="animate-pulse" />
            </g>
          )}

          {/* Standard dynamic flow routes (particles) */}
          {gates.map((g) => {
            const coords = gateCoordinates[g.id];
            if (!coords || g.status === 'LOCKED' || g.status === 'CLOSED') return null;
            
            // Draw visual connection lines from gates to stadium bowl
            const angle = gateAngles[g.id];
            const radians = (angle * Math.PI) / 180;
            const innerX = 250 + 120 * Math.cos(radians);
            const innerY = 250 - 120 * Math.sin(radians);
            
            return (
              <line 
                key={`flow-${g.id}`} 
                x1={coords.x} 
                y1={coords.y} 
                x2={innerX} 
                y2={innerY} 
                stroke={getDensityColor(g.current_density, g.status)} 
                strokeWidth={g.current_density * 4 + 0.5} 
                opacity="0.3"
                strokeDasharray="4,6"
              />
            );
          })}

          {/* Render Gate Nodes */}
          {gates.map((g) => {
            const coords = gateCoordinates[g.id];
            if (!coords) return null;
            
            const isLocked = g.status === 'LOCKED';
            const color = getDensityColor(g.current_density, g.status);

            return (
              <g key={g.id} className="cursor-pointer group">
                {/* Pulsing ring for locked/critical gates */}
                {isLocked && (
                  <circle cx={coords.x} cy={coords.y} r="22" fill="none" stroke="#ef4444" strokeWidth="2" className="animate-ping" opacity="0.6" />
                )}
                
                {/* Gate circle node */}
                <circle 
                  cx={coords.x} 
                  cy={coords.y} 
                  r={isLocked ? "14" : "12"} 
                  fill={isLocked ? "rgba(239, 68, 68, 0.2)" : "rgba(15, 23, 42, 0.8)"} 
                  stroke={color} 
                  strokeWidth="2.5" 
                />

                {/* Smaller density indicator dot */}
                {!isLocked && g.status === 'OPEN' && (
                  <circle cx={coords.x} cy={coords.y} r="4" fill={color} />
                )}

                {/* Gate letter label */}
                <text 
                  x={coords.x} 
                  y={coords.y + 4} 
                  fill="white" 
                  fontSize="10" 
                  fontWeight="bold" 
                  textAnchor="middle"
                >
                  {g.name.split(' ')[1]}
                </text>

                {/* Tooltip on hover */}
                <title>{`${g.name} - Status: ${g.status}, Density: ${(g.current_density * 100).toFixed(0)}%`}</title>
              </g>
            );
          })}

          {/* Render Volunteers */}
          {volunteers.map((v) => {
            if (v.status === 'OFFLINE') return null;
            const coords = convertGpsToSvg(v.lat, v.lng);
            
            return (
              <g key={v.id}>
                {/* Pulsing radius */}
                <circle 
                  cx={coords.x} 
                  cy={coords.y} 
                  r="10" 
                  fill="none" 
                  stroke={v.status === 'DEPLOYED' ? "#38bdf8" : "#10b981"} 
                  strokeWidth="1" 
                  className="animate-ping" 
                  opacity="0.5" 
                />
                
                {/* Solid GPS Dot */}
                <circle 
                  cx={coords.x} 
                  cy={coords.y} 
                  r="5" 
                  fill={v.status === 'DEPLOYED' ? "#0ea5e9" : "#10b981"} 
                  stroke="white" 
                  strokeWidth="1" 
                />
                <title>{`Volunteer: ${v.name} (${v.status})`}</title>
              </g>
            );
          })}

          {/* Render Active Incidents */}
          {incidents.filter(i => i.status === 'ACTIVE').map((inc) => {
            // Place incident markers near their reported location names
            // Simple mapping to coordinate areas
            let x = 250;
            let y = 250;
            const loc = inc.location.toLowerCase();
            if (loc.includes('gate a')) { x = gateCoordinates.gate_a.x; y = gateCoordinates.gate_a.y - 30; }
            else if (loc.includes('gate b')) { x = gateCoordinates.gate_b.x + 20; y = gateCoordinates.gate_b.y - 20; }
            else if (loc.includes('gate c')) { x = gateCoordinates.gate_c.x + 30; y = gateCoordinates.gate_c.y; }
            else if (loc.includes('gate d')) { x = gateCoordinates.gate_d.x + 20; y = gateCoordinates.gate_d.y + 20; }
            else if (loc.includes('gate e')) { x = gateCoordinates.gate_e.x; y = gateCoordinates.gate_e.y + 30; }
            else if (loc.includes('gate f')) { x = gateCoordinates.gate_f.x - 20; y = gateCoordinates.gate_f.y + 20; }
            else if (loc.includes('gate g')) { x = gateCoordinates.gate_g.x - 30; y = gateCoordinates.gate_g.y; }
            else if (loc.includes('gate h')) { x = gateCoordinates.gate_h.x - 20; y = gateCoordinates.gate_h.y - 20; }
            else { x = 250; y = 180; } // default to center field

            return (
              <g key={inc.id} className="animate-bounce">
                <circle cx={x} cy={y} r="18" fill="rgba(239, 68, 68, 0.25)" stroke="#ef4444" strokeWidth="1.5" className="pulse-red-glow" />
                <path 
                  d="M 0 -8 L 8 6 L -8 6 Z" 
                  fill="#ef4444" 
                  transform={`translate(${x}, ${y})`}
                />
                <circle cx={x} cy={y + 2} r="2" fill="white" />
                <title>{`CRITICAL INCIDENT: ${inc.type}\nLocation: ${inc.location}`}</title>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Map legend */}
      <div className="grid grid-cols-4 gap-2 border-t border-white/5 pt-4 text-[10px] text-slate-400">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#10b981]" />
          <span>Density &lt; 30%</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#38bdf8]" />
          <span>Density 30%-60%</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#f59e0b]" />
          <span>Density 60%-85%</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#ef4444] animate-ping" />
          <span className="font-semibold text-red-400">Lockdown/Critical</span>
        </div>
      </div>
    </div>
  );
};
