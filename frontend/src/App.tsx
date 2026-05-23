import React from 'react';
import { SocketProvider, useSocket } from './context/SocketContext';
import { StadiumMap } from './components/StadiumMap';
import { CommandPanel } from './components/CommandPanel';
import { IncidentConsole } from './components/IncidentConsole';
import { MobileAppMockup } from './components/MobileAppMockup';
import { Shield, Activity, Sparkles, HardHat } from 'lucide-react';

const DashboardContent: React.FC = () => {
  const { connected, status } = useSocket();

  const getSystemStatusHeaderColor = () => {
    switch (status.system_status) {
      case 'NORMAL':
        return 'border-emerald-500/30 bg-emerald-500/5 text-emerald-400';
      case 'WARNING':
        return 'border-amber-500/30 bg-amber-500/5 text-amber-400';
      case 'EVACUATION':
        return 'border-rose-500/50 bg-rose-500/10 text-rose-400 animate-pulse';
    }
  };

  return (
    <div className="min-h-screen bg-[#030712] text-slate-100 flex flex-col justify-between">
      {/* 1. Header Navigation Console */}
      <header className="border-b border-white/5 bg-slate-950/70 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-sky-500/10 border border-sky-400/20 text-sky-400 shadow-[0_0_15px_rgba(56,189,248,0.1)]">
              <Shield className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-extrabold text-white tracking-wide">SMART STADIUM</h1>
                <span className="text-[9px] uppercase bg-sky-500/20 text-sky-400 border border-sky-400/30 px-1.5 py-0.5 rounded font-bold tracking-widest">
                  OPS C2
                </span>
              </div>
              <p className="text-xs text-slate-400">Crowd Intelligence & Emergency Command System</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* System Status Banner */}
            <div className={`px-4 py-1.5 rounded-xl border flex items-center gap-2 text-xs font-semibold ${getSystemStatusHeaderColor()}`}>
              <Activity className="w-4 h-4" />
              <span>Status: {status.system_status}</span>
            </div>

            {/* Socket Status Indicator */}
            <div className="flex items-center gap-2">
              <span className={`w-2.5 h-2.5 rounded-full ${connected ? 'bg-emerald-500 shadow-[0_0_8px_#10b981]' : 'bg-rose-500 animate-ping'}`} />
              <span className="text-xs text-slate-400">{connected ? 'Telemetry Link Online' : 'Connecting to Server...'}</span>
            </div>
          </div>
        </div>
      </header>

      {/* 2. Main Workstation Workspace Grid */}
      <main className="max-w-7xl mx-auto px-6 py-6 flex-1 w-full space-y-6">
        {/* Row 1: Stadium Twin & Emergency Incident Management Console */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Spatial twin heatmap map */}
          <div className="lg:col-span-2">
            <StadiumMap />
          </div>

          {/* Incident console */}
          <div>
            <IncidentConsole />
          </div>
        </div>

        {/* Row 2: Dynamic overrides, Telemetry log counters & Side-by-Side mobile app viewer */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Controls and telemetry counts (3 columns wide) */}
          <div className="lg:col-span-3">
            <CommandPanel />
          </div>

          {/* Dedicated mobile app viewer (1 column wide) */}
          <div className="bg-slate-950/40 border border-white/5 rounded-3xl p-4 flex flex-col justify-center items-center shadow-lg">
            <div className="text-center mb-3">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5 justify-center">
                <Sparkles className="w-3.5 h-3.5 text-yellow-400" /> Mobile Fan Link
              </h4>
              <p className="text-[10px] text-slate-500">Live dynamic routing viewport simulation</p>
            </div>
            <MobileAppMockup />
          </div>
        </div>
      </main>

      {/* 3. Footer Operations Log info */}
      <footer className="border-t border-white/5 bg-slate-950/50 py-4 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-6 flex justify-between items-center text-[10px]">
          <p>© 2026 Smart Stadium Command Infrastructure. All rights reserved.</p>
          <div className="flex items-center gap-1.5">
            <HardHat className="w-3.5 h-3.5 text-yellow-500" />
            <span>Developer Sandbox Mode (Cricket Stadium Layout)</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

function App() {
  return (
    <SocketProvider>
      <DashboardContent />
    </SocketProvider>
  );
}

export default App;
