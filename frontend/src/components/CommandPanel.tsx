import React from 'react';
import { useSocket, Gate } from '../context/SocketContext';
import { Sparkles, UserCheck, CloudRain, Car, RefreshCw, Users } from 'lucide-react';

export const CommandPanel: React.FC = () => {
  const { gates, status, applyOverride, scanTicket, requestAiAnalysis } = useSocket();
  const [aiReport, setAiReport] = React.useState<string>('');
  const [aiLoading, setAiLoading] = React.useState<boolean>(false);

  const getStatusBadge = (s: Gate['status']) => {
    switch (s) {
      case 'OPEN':
        return 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400';
      case 'CLOSED':
        return 'bg-slate-500/10 border-slate-500/30 text-slate-400';
      case 'LOCKED':
        return 'bg-rose-500/20 border-rose-500/40 text-rose-400 animate-pulse';
      case 'REROUTED':
        return 'bg-amber-500/10 border-amber-500/30 text-amber-400';
    }
  };

  const handleAiAudit = async () => {
    setAiLoading(true);
    setAiReport('Analyzing real-time crowd metrics with Gemini...');
    const result = await requestAiAnalysis();
    setAiReport(result);
    setAiLoading(false);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* 1. Gate Telemetry & Controls */}
      <div className="glass-panel rounded-2xl p-6 lg:col-span-2 flex flex-col justify-between">
        <div>
          <div className="flex justify-between items-center mb-4">
            <div>
              <h3 className="text-lg font-bold text-white tracking-wide">Dynamic Gate Operations</h3>
              <p className="text-xs text-slate-400">Crowd pacing, staggered entry & overrides</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[340px] overflow-y-auto pr-1">
            {gates.map((gate) => {
              const densityPercent = Math.min(100, Math.round(gate.current_density * 100));
              
              return (
                <div key={gate.id} className="bg-slate-950/40 border border-white/5 rounded-xl p-3 flex flex-col justify-between gap-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="text-sm font-semibold text-white">{gate.name}</h4>
                      <p className="text-[10px] text-slate-400">Max Cap: {gate.capacity.toLocaleString()}</p>
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-medium border ${getStatusBadge(gate.status)}`}>
                      {gate.status}
                    </span>
                  </div>

                  {/* Density Bar */}
                  <div>
                    <div className="flex justify-between text-[10px] mb-1">
                      <span className="text-slate-400">Gate Congestion</span>
                      <span className={densityPercent > 80 ? 'text-rose-400 font-bold' : 'text-slate-300'}>
                        {densityPercent}%
                      </span>
                    </div>
                    <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
                      <div 
                        className={`h-full rounded-full transition-all duration-500 ${
                          densityPercent > 85 
                            ? 'bg-rose-500' 
                            : densityPercent > 60 
                            ? 'bg-amber-500' 
                            : 'bg-emerald-500'
                        }`}
                        style={{ width: `${densityPercent}%` }}
                      />
                    </div>
                  </div>

                  {/* Manual Controls */}
                  <div className="flex justify-between gap-2 border-t border-white/5 pt-2">
                    <button
                      onClick={() => scanTicket(gate.id)}
                      disabled={gate.status === 'LOCKED' || gate.status === 'CLOSED'}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-medium transition disabled:opacity-30 flex items-center gap-1 text-slate-300"
                    >
                      <UserCheck className="w-3 h-3" /> Scan ticket
                    </button>
                    <div className="flex gap-1">
                      {gate.status !== 'OPEN' ? (
                        <button
                          onClick={() => applyOverride(gate.id, 'OPEN')}
                          className="px-2 py-1 rounded bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] font-medium transition"
                        >
                          Unlock
                        </button>
                      ) : (
                        <button
                          onClick={() => applyOverride(gate.id, 'LOCKED')}
                          className="px-2 py-1 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 text-[10px] font-medium transition"
                        >
                          Lockdown
                        </button>
                      )}
                      <button
                        onClick={() => applyOverride(gate.id, gate.status === 'CLOSED' ? 'OPEN' : 'CLOSED')}
                        className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-400 text-[10px] font-medium transition"
                      >
                        {gate.status === 'CLOSED' ? 'Open' : 'Close'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 2. Operations Metrics & AI Auditor */}
      <div className="flex flex-col gap-6">
        {/* Statistics Widgets */}
        <div className="glass-panel rounded-2xl p-6 flex flex-col justify-between gap-4">
          <h3 className="text-md font-bold text-white tracking-wide">Logistical Status</h3>
          
          <div className="space-y-4">
            {/* Occupancy */}
            <div className="bg-slate-950/40 p-3 rounded-xl border border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-blue-500/10 text-blue-400">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs text-slate-400">Live Occupancy</h4>
                  <p className="text-lg font-bold text-white">{status.occupancy.toLocaleString()} / 100K</p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-400">Capacity Rate</span>
                <p className="text-xs font-semibold text-blue-400">{(status.occupancy / 1000).toFixed(1)}%</p>
              </div>
            </div>

            {/* Weather Risk */}
            <div className="bg-slate-950/40 p-3 rounded-xl border border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400">
                  <CloudRain className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs text-slate-400">Weather Risk ({status.weather_condition})</h4>
                  <p className="text-lg font-bold text-white">{Math.round(status.weather_risk * 100)}%</p>
                </div>
              </div>
              <div className="w-16 bg-slate-900 h-2 rounded-full overflow-hidden">
                <div 
                  className={`h-full rounded-full ${status.weather_risk > 0.5 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                  style={{ width: `${status.weather_risk * 100}%` }}
                />
              </div>
            </div>

            {/* Parking */}
            <div className="bg-slate-950/40 p-3 rounded-xl border border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-purple-500/10 text-purple-400">
                  <Car className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs text-slate-400">Smart Parking Slots</h4>
                  <p className="text-lg font-bold text-white">{Math.round(status.parking_utilization * 100)}% Occupied</p>
                </div>
              </div>
              <div className="w-16 bg-slate-900 h-2 rounded-full overflow-hidden">
                <div 
                  className="h-full rounded-full bg-purple-500"
                  style={{ width: `${status.parking_utilization * 100}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Gemini AI Auditor Panel */}
        <div className="glass-panel rounded-2xl p-6 flex-1 flex flex-col justify-between gap-4">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-md font-bold text-white tracking-wide flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-sky-400" /> Gemini Operations Audit
              </h3>
              <p className="text-[10px] text-slate-400">Real-time LLM operations analyzer</p>
            </div>
            <button 
              onClick={handleAiAudit}
              disabled={aiLoading}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-400 border border-sky-400/20 text-xs font-semibold flex items-center gap-1 disabled:opacity-40"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${aiLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="flex-1 bg-slate-950/60 border border-white/5 rounded-xl p-3 overflow-y-auto max-h-[140px] text-[11px] font-mono leading-relaxed text-slate-300">
            {aiReport ? (
              <div className="whitespace-pre-line">{aiReport}</div>
            ) : (
              <span className="text-slate-500 italic">Click the audit button to fetch a real-time Gemini AI operational assessment of stadium safety metrics.</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
