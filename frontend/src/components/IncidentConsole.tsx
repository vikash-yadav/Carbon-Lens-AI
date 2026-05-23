import React, { useState } from 'react';
import { useSocket, Incident } from '../context/SocketContext';
import { AlertCircle, PlusCircle, CheckCircle, Zap, ShieldAlert } from 'lucide-react';

export const IncidentConsole: React.FC = () => {
  const { incidents, triggerEmergency, resolveIncident } = useSocket();
  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState({
    type: 'Medical Emergency',
    severity: 'MEDIUM',
    location: 'Gate A (North Wing)',
    description: ''
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    triggerEmergency({
      type: formData.type,
      severity: formData.severity,
      location: formData.location,
      description: formData.description || `Mock incident: ${formData.type} triggered at ${formData.location}.`
    });
    setShowAddForm(false);
    setFormData(prev => ({ ...prev, description: '' }));
  };

  const getSeverityStyle = (sev: Incident['severity']) => {
    switch (sev) {
      case 'CRITICAL':
        return 'bg-rose-500/20 border-rose-500/40 text-rose-400 font-bold animate-pulse';
      case 'HIGH':
        return 'bg-amber-500/20 border-amber-500/40 text-amber-400 font-semibold';
      case 'MEDIUM':
        return 'bg-blue-500/10 border-blue-500/30 text-blue-400';
      case 'LOW':
        return 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400';
    }
  };

  return (
    <div className="glass-panel rounded-2xl p-6 h-[580px] flex flex-col justify-between">
      <div>
        <div className="flex justify-between items-center mb-4">
          <div>
            <h3 className="text-lg font-bold text-white tracking-wide">Emergency Command Center</h3>
            <p className="text-xs text-slate-400">Incident intelligence, dispatch & audits</p>
          </div>
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold transition"
          >
            <PlusCircle className="w-4 h-4" /> Log Incident
          </button>
        </div>

        {/* Add Incident Form Modal-like view */}
        {showAddForm ? (
          <form onSubmit={handleSubmit} className="bg-slate-950/80 border border-sky-500/20 rounded-xl p-4 space-y-3 mb-4 animate-fadeIn">
            <h4 className="text-xs font-bold text-sky-400 uppercase tracking-wide">Report Emergency Incident</h4>
            
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Incident Type</label>
                <select
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                  className="w-full text-xs p-2 rounded glass-input"
                >
                  <option value="Medical Emergency">Medical Emergency</option>
                  <option value="Fire Outbreak">Fire Outbreak</option>
                  <option value="Crowd Surge Bottleneck">Crowd Surge Bottleneck</option>
                  <option value="Structural Hazard">Structural Hazard</option>
                  <option value="Suspicious Object">Suspicious Object</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Severity Level</label>
                <select
                  value={formData.severity}
                  onChange={(e) => setFormData({ ...formData, severity: e.target.value })}
                  className="w-full text-xs p-2 rounded glass-input"
                >
                  <option value="LOW">LOW</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="HIGH">HIGH</option>
                  <option value="CRITICAL">CRITICAL (Trigger Evac)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Location Zone</label>
              <select
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                className="w-full text-xs p-2 rounded glass-input"
              >
                <option value="Gate A (North Wing)">Gate A (North Wing)</option>
                <option value="Gate B (North-East)">Gate B (North-East)</option>
                <option value="Gate C (East Pavilion)">Gate C (East Pavilion)</option>
                <option value="Gate D (South-East)">Gate D (South-East)</option>
                <option value="Gate E (South Wing)">Gate E (South Wing)</option>
                <option value="Gate F (South-West)">Gate F (South-West)</option>
                <option value="Gate G (West Pavilion)">Gate G (West Pavilion)</option>
                <option value="Gate H (North-West)">Gate H (North-West)</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Description (Optional)</label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Details of structural damage, smoke location, crowd panic etc..."
                className="w-full text-xs p-2 rounded h-16 glass-input resize-none"
              />
            </div>

            <div className="flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 rounded bg-rose-600 hover:bg-rose-700 text-white font-semibold transition"
              >
                Dispatch Alerts
              </button>
            </div>
          </form>
        ) : null}

        {/* Incidents List */}
        <div className="space-y-4 overflow-y-auto max-h-[460px] pr-1">
          {incidents.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 border border-dashed border-white/5 rounded-xl text-slate-500">
              <ShieldAlert className="w-10 h-10 mb-2 opacity-30" />
              <p className="text-xs">No active emergency incidents reported.</p>
              <p className="text-[10px] text-slate-600">Stadium security state is clear</p>
            </div>
          ) : (
            incidents.map((inc) => (
              <div 
                key={inc.id} 
                className={`border rounded-xl p-4 bg-slate-950/20 transition-all ${
                  inc.status === 'ACTIVE' 
                    ? inc.severity === 'CRITICAL'
                      ? 'border-rose-500/30 bg-rose-950/5'
                      : 'border-amber-500/20 bg-amber-950/5'
                    : 'border-white/5 opacity-55'
                }`}
              >
                <div className="flex justify-between items-start mb-2">
                  <div className="flex items-center gap-2">
                    <AlertCircle className={`w-4 h-4 ${inc.status === 'ACTIVE' ? 'text-rose-500' : 'text-slate-500'}`} />
                    <h4 className="text-sm font-bold text-white">{inc.type}</h4>
                  </div>
                  <div className="flex gap-2">
                    <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${getSeverityStyle(inc.severity)}`}>
                      {inc.severity}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[9px] font-semibold border ${
                      inc.status === 'ACTIVE' 
                        ? 'bg-rose-500/10 border-rose-500/20 text-rose-400 animate-pulse' 
                        : 'bg-slate-800 border-slate-700 text-slate-400'
                    }`}>
                      {inc.status}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-400 mb-2">
                  <p>📍 Location: <span className="text-slate-200 font-semibold">{inc.location}</span></p>
                  <p>🕒 Detected: <span className="text-slate-200">{new Date(inc.detected_ts).toLocaleTimeString()}</span></p>
                </div>

                <p className="text-xs text-slate-300 mb-3 bg-black/20 p-2 rounded border border-white/5">
                  {inc.description}
                </p>

                {/* Gemini AI recommendation panel */}
                {inc.recommendations && (
                  <div className="border border-sky-500/10 bg-sky-950/10 rounded-lg p-3 text-[11px] text-sky-200 leading-relaxed font-mono">
                    <div className="flex items-center gap-1.5 text-sky-400 font-bold mb-1 border-b border-sky-400/10 pb-1">
                      <Zap className="w-3.5 h-3.5 fill-sky-400 animate-pulse" />
                      Gemini Live Dispatch Directive (Confidence: {Math.round(inc.ai_confidence * 100)}%)
                    </div>
                    <div className="whitespace-pre-line text-slate-300">{inc.recommendations}</div>
                  </div>
                )}

                {inc.status === 'ACTIVE' && (
                  <div className="flex justify-end mt-3 border-t border-white/5 pt-2">
                    <button
                      onClick={() => resolveIncident(inc.id)}
                      className="flex items-center gap-1 px-3 py-1 rounded bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold transition"
                    >
                      <CheckCircle className="w-3.5 h-3.5" /> Resolve & Clear Gates
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
