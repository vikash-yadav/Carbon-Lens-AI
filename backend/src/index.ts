import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import { initDb } from './db';
import { createApiRouter } from './routes/api';
import { handleEvent } from './orchestrator/stateMachine';

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Root check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

// Setup APIs
app.use('/api', createApiRouter(io));

// WebSocket Events handler
io.on('connection', (socket) => {
  console.log(`[WEBSOCKET] Client connected: ${socket.id}`);
  
  socket.on('disconnect', () => {
    console.log(`[WEBSOCKET] Client disconnected: ${socket.id}`);
  });
});

// Initialize database and start server
initDb()
  .then(() => {
    console.log('[DATABASE] SQLite Database initialized & seeded.');
    server.listen(port, () => {
      console.log(`[SERVER] Smart Stadium Backend running on port ${port}`);
      startSimulation();
    });
  })
  .catch((err) => {
    console.error('[DATABASE] Initialization failed:', err);
  });

// Stadium Event Simulation Engine
function startSimulation() {
  console.log('[SIMULATOR] Starting Stadium Crowd Telemetry Simulation...');
  
  // 1. Simulate Ticket Scans (happens every 3 seconds)
  setInterval(async () => {
    // Pick a random open gate
    const gateIds = ['gate_a', 'gate_b', 'gate_c', 'gate_d', 'gate_e', 'gate_f', 'gate_g', 'gate_h'];
    const randomGate = gateIds[Math.floor(Math.random() * gateIds.length)];

    await handleEvent({
      type: 'TICKET_SCAN',
      timestamp: new Date().toISOString(),
      payload: { gateId: randomGate, ticketId: `TCK-${Math.floor(100000 + Math.random() * 900000)}` }
    }, io);
  }, 4000);

  // 2. Simulate Crowd Surges or fluctuations (happens every 10 seconds)
  setInterval(async () => {
    const gateIds = ['gate_a', 'gate_b', 'gate_c', 'gate_d', 'gate_e', 'gate_f', 'gate_g', 'gate_h'];
    const randomGate = gateIds[Math.floor(Math.random() * gateIds.length)];
    
    // Simulate current density change
    // If a gate is locked, don't change density
    // Let's generate a density value between 0.1 and 0.95
    const newDensity = Math.random() > 0.85 ? 0.88 : Math.random() * 0.7;

    await handleEvent({
      type: 'CROWD_SURGE',
      timestamp: new Date().toISOString(),
      payload: { gateId: randomGate, density: parseFloat(newDensity.toFixed(3)) }
    }, io);
  }, 10000);

  // 3. Simulate Volunteer walking movements (happens every 5 seconds)
  setInterval(async () => {
    const volunteerIds = ['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8'];
    const randomVolunteer = volunteerIds[Math.floor(Math.random() * volunteerIds.length)];
    
    // Base center of stadium: lat 28.5925, lng 77.2685
    // Add small random noise to simulate walking around stadium
    const deltaLat = (Math.random() - 0.5) * 0.0015;
    const deltaLng = (Math.random() - 0.5) * 0.0015;

    await handleEvent({
      type: 'VOLUNTEER_GPS',
      timestamp: new Date().toISOString(),
      payload: {
        volunteerId: randomVolunteer,
        lat: 28.5925 + deltaLat,
        lng: 77.2685 + deltaLng
      }
    }, io);
  }, 5000);
}
