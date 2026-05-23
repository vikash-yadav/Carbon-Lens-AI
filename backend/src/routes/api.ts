import { Router, Request, Response } from 'express';
import { Server } from 'socket.io';
import * as db from '../db';
import { handleEvent } from '../orchestrator/stateMachine';
import { analyzeCrowdStatus } from '../ai/gemini';

export const createApiRouter = (io: Server): Router => {
  const router = Router();

  // Get stadium current state
  router.get('/status', async (req: Request, res: Response) => {
    try {
      const status = await db.getLatestStatus();
      res.json(status || { occupancy: 18500, weather_risk: 0.05, weather_condition: 'Clear', parking_utilization: 0.48, system_status: 'NORMAL' });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Get all gates
  router.get('/gates', async (req: Request, res: Response) => {
    try {
      const gates = await db.getGates();
      res.json(gates);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Get all incidents
  router.get('/incidents', async (req: Request, res: Response) => {
    try {
      const incidents = await db.getIncidents();
      res.json(incidents);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Get all volunteers
  router.get('/volunteers', async (req: Request, res: Response) => {
    try {
      const volunteers = await db.getVolunteers();
      res.json(volunteers);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Trigger manual emergency incident
  router.post('/emergency', async (req: Request, res: Response) => {
    const { type, severity, location, description } = req.body;
    if (!type || !severity || !location) {
      return res.status(400).json({ error: 'Missing type, severity, or location' });
    }

    try {
      await handleEvent({
        type: 'EMERGENCY_TRIGGER',
        timestamp: new Date().toISOString(),
        payload: { type, severity, location, description: description || `Manual override alert raised at ${location}.` }
      }, io);
      res.status(202).json({ status: 'Emergency trigger initiated' });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Resolve incident
  router.post('/resolve', async (req: Request, res: Response) => {
    const { incidentId } = req.body;
    if (!incidentId) {
      return res.status(400).json({ error: 'Missing incidentId' });
    }

    try {
      await handleEvent({
        type: 'RESOLVE_INCIDENT',
        timestamp: new Date().toISOString(),
        payload: { incidentId }
      }, io);
      res.status(200).json({ status: 'Incident resolution sequence completed' });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Manual Gate Override
  router.post('/override', async (req: Request, res: Response) => {
    const { gateId, targetStatus } = req.body;
    if (!gateId || !targetStatus) {
      return res.status(400).json({ error: 'Missing gateId or targetStatus' });
    }

    try {
      await handleEvent({
        type: 'MANUAL_OVERRIDE',
        timestamp: new Date().toISOString(),
        payload: { type: 'GATE_CONTROL', gateId, targetStatus }
      }, io);
      res.status(200).json({ status: `Gate ${gateId} status set to ${targetStatus}` });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Simulate Ticket Scan
  router.post('/scan-ticket', async (req: Request, res: Response) => {
    const { gateId, ticketId } = req.body;
    if (!gateId) {
      return res.status(400).json({ error: 'Missing gateId' });
    }

    try {
      await handleEvent({
        type: 'TICKET_SCAN',
        timestamp: new Date().toISOString(),
        payload: { gateId, ticketId: ticketId || `TCK-${Math.floor(100000 + Math.random() * 900000)}` }
      }, io);
      res.status(200).json({ status: 'Ticket scanned successfully' });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Trigger Gemini analysis of current status
  router.post('/ai-analyze', async (req: Request, res: Response) => {
    try {
      const gates = await db.getGates();
      const status = await db.getLatestStatus();
      const report = await analyzeCrowdStatus(gates, status?.occupancy || 18500);
      res.json({ report });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
};
