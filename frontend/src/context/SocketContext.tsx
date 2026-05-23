/// <reference types="vite/client" />
import React, { createContext, useContext, useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 
  (window.location.hostname === 'localhost' ? 'http://localhost:5000' : window.location.origin);

export interface Gate {
  id: string;
  name: string;
  capacity: number;
  current_density: number;
  status: 'OPEN' | 'CLOSED' | 'LOCKED' | 'REROUTED';
}

export interface Incident {
  id: string;
  type: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  location: string;
  status: 'ACTIVE' | 'RESOLVED';
  detected_ts: string;
  description: string;
  ai_confidence: number;
  recommendations: string;
}

export interface Volunteer {
  id: string;
  name: string;
  status: 'IDLE' | 'DEPLOYED' | 'OFFLINE';
  lat: number;
  lng: number;
  assigned_task?: string;
}

export interface StadiumStatus {
  occupancy: number;
  weather_risk: number;
  weather_condition: string;
  parking_utilization: number;
  system_status: 'NORMAL' | 'WARNING' | 'EVACUATION';
}

interface PushNotification {
  target: 'ALL' | 'FAN_APP';
  title: string;
  body: string;
  severity: 'INFO' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  action?: 'REROUTE' | 'EVACUATE' | 'INFO';
  lockdownGateId?: string;
  targetGateId?: string;
  timestamp: string;
}

interface SocketContextType {
  socket: Socket | null;
  gates: Gate[];
  incidents: Incident[];
  volunteers: Volunteer[];
  status: StadiumStatus;
  notifications: PushNotification[];
  connected: boolean;
  scanTicket: (gateId: string) => void;
  triggerEmergency: (data: { type: string; severity: string; location: string; description: string }) => void;
  resolveIncident: (incidentId: string) => void;
  applyOverride: (gateId: string, targetStatus: string) => void;
  requestAiAnalysis: () => Promise<string>;
  clearNotifications: () => void;
}

const SocketContext = createContext<SocketContextType | undefined>(undefined);

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [gates, setGates] = useState<Gate[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [volunteers, setVolunteers] = useState<Volunteer[]>([]);
  const [status, setStatus] = useState<StadiumStatus>({
    occupancy: 18500,
    weather_risk: 0.05,
    weather_condition: 'Clear',
    parking_utilization: 0.48,
    system_status: 'NORMAL'
  });
  const [notifications, setNotifications] = useState<PushNotification[]>([]);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    // Connect to backend server
    const newSocket = io(BACKEND_URL);
    setSocket(newSocket);

    newSocket.on('connect', () => {
      setConnected(true);
      console.log('Connected to command system websocket');
      // Fetch initial data
      fetchInitialData();
    });

    newSocket.on('disconnect', () => {
      setConnected(false);
    });

    newSocket.on('TELEMETRY_UPDATE', (data: any) => {
      if (data.gates) setGates(data.gates);
      if (data.status) setStatus(data.status);
      if (data.incidents) setIncidents(data.incidents);
      if (data.volunteers) setVolunteers(data.volunteers);
    });

    newSocket.on('INCIDENT_TRIGGERED', (incident: Incident) => {
      setIncidents(prev => [incident, ...prev.filter(i => i.id !== incident.id)]);
    });

    newSocket.on('PUSH_NOTIFICATION', (notif: any) => {
      setNotifications(prev => [
        { ...notif, timestamp: new Date().toLocaleTimeString() },
        ...prev
      ]);
    });

    return () => {
      newSocket.close();
    };
  }, []);

  const fetchInitialData = async () => {
    try {
      const [statusRes, gatesRes, incidentsRes, volunteersRes] = await Promise.all([
        fetch(`${BACKEND_URL}/api/status`),
        fetch(`${BACKEND_URL}/api/gates`),
        fetch(`${BACKEND_URL}/api/incidents`),
        fetch(`${BACKEND_URL}/api/volunteers`)
      ]);

      setStatus(await statusRes.json());
      setGates(await gatesRes.json());
      setIncidents(await incidentsRes.json());
      setVolunteers(await volunteersRes.json());
    } catch (e) {
      console.error('Failed to fetch initial telemetry:', e);
    }
  };

  const scanTicket = (gateId: string) => {
    fetch(`${BACKEND_URL}/api/scan-ticket`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gateId })
    });
  };

  const triggerEmergency = (data: { type: string; severity: string; location: string; description: string }) => {
    fetch(`${BACKEND_URL}/api/emergency`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
  };

  const resolveIncident = (incidentId: string) => {
    fetch(`${BACKEND_URL}/api/resolve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ incidentId })
    });
  };

  const applyOverride = (gateId: string, targetStatus: string) => {
    fetch(`${BACKEND_URL}/api/override`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gateId, targetStatus })
    });
  };

  const requestAiAnalysis = async (): Promise<string> => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/ai-analyze`, { method: 'POST' });
      const data = await res.json();
      return data.report;
    } catch (e) {
      return 'Failed to reach AI assessment server.';
    }
  };

  const clearNotifications = () => setNotifications([]);

  return (
    <SocketContext.Provider value={{
      socket, gates, incidents, volunteers, status, notifications, connected,
      scanTicket, triggerEmergency, resolveIncident, applyOverride, requestAiAnalysis, clearNotifications
    }}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (context === undefined) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};
