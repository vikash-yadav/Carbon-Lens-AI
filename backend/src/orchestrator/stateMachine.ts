import { Server } from 'socket.io';
import * as db from '../db';
import { generateEmergencyDirectives, analyzeCrowdStatus } from '../ai/gemini';

export interface StadiumEvent {
  type: 'TICKET_SCAN' | 'CROWD_SURGE' | 'EMERGENCY_TRIGGER' | 'RESOLVE_INCIDENT' | 'VOLUNTEER_GPS' | 'WEATHER_ALERT' | 'MANUAL_OVERRIDE';
  timestamp: string;
  payload: any;
}

export const handleEvent = async (event: StadiumEvent, io: Server): Promise<void> => {
  // Log the event to console
  console.log(`[ORCHESTRATOR] Event: ${event.type} at ${event.timestamp}`);

  try {
    switch (event.type) {
      case 'TICKET_SCAN': {
        const { gateId, ticketId } = event.payload;
        // Fetch gate to check density
        const gates = await db.getGates();
        const gate = gates.find(g => g.id === gateId);
        if (gate) {
          // Increment density slightly per ticket scan
          let newDensity = gate.current_density + 0.005;
          if (newDensity > 1.0) newDensity = 1.0;
          await db.updateGateDensity(gateId, newDensity);

          // Get latest status log to update total occupancy
          const currentStatus = await db.getLatestStatus();
          const newOccupancy = (currentStatus?.occupancy || 18500) + 1;
          await db.addStatusLog(
            newOccupancy,
            currentStatus?.weather_risk || 0.05,
            currentStatus?.weather_condition || 'Clear',
            currentStatus?.parking_utilization || 0.48,
            currentStatus?.system_status || 'NORMAL'
          );

          // Emit update to all connected dashboard and fan clients
          io.emit('TELEMETRY_UPDATE', {
            gates: await db.getGates(),
            status: await db.getLatestStatus(),
            ticketScan: { gateId, ticketId, timestamp: event.timestamp }
          });
        }
        break;
      }

      case 'CROWD_SURGE': {
        const { gateId, density } = event.payload;
        await db.updateGateDensity(gateId, density);

        // If density exceeds 85%, check if we should trigger an alert
        if (density >= 0.85) {
          const gates = await db.getGates();
          const gate = gates.find(g => g.id === gateId);
          
          const incidentId = `inc_surge_${Date.now()}`;
          const newIncident: db.Incident = {
            id: incidentId,
            type: 'Crowd Surge Bottleneck',
            severity: 'HIGH',
            location: gate?.name || gateId,
            status: 'ACTIVE',
            detected_ts: new Date().toISOString(),
            description: `Sensor streams report critical density warning at ${gate?.name} (${(density * 100).toFixed(0)}%). Flow velocity reduced to < 0.2m/s. Risk of compression bottleneck.`,
            ai_confidence: 0.94,
            recommendations: 'Awaiting AI recommendation...'
          };

          // Generate dynamic advisory using Gemini
          newIncident.recommendations = await generateEmergencyDirectives(newIncident, gates);
          await db.addIncident(newIncident);

          // Automatically set gate status to REROUTED
          await db.updateGateStatus(gateId, 'REROUTED');

          // Trigger Socket.io alerts
          io.emit('INCIDENT_TRIGGERED', newIncident);
          io.emit('TELEMETRY_UPDATE', {
            gates: await db.getGates(),
            incidents: await db.getIncidents()
          });

          // Send direct push notification for mobile fans
          io.emit('PUSH_NOTIFICATION', {
            target: 'FAN_APP',
            title: `Gate Redirect Alert: Avoid ${gate?.name}`,
            body: `Gate ${gate?.name} is highly congested. You have been dynamically rerouted to the nearest open gate. Please check navigation map.`,
            severity: 'HIGH',
            action: 'REROUTE',
            targetGateId: 'gate_b' // Fallback reroute target
          });
        } else {
          io.emit('TELEMETRY_UPDATE', {
            gates: await db.getGates()
          });
        }
        break;
      }

      case 'EMERGENCY_TRIGGER': {
        const { type, severity, location, description } = event.payload;
        const incidentId = `inc_emerg_${Date.now()}`;
        const gates = await db.getGates();

        const newIncident: db.Incident = {
          id: incidentId,
          type,
          severity,
          location,
          status: 'ACTIVE',
          detected_ts: new Date().toISOString(),
          description,
          ai_confidence: 0.98,
          recommendations: 'Computing optimal escape paths...'
        };

        // Compute AI recommendations
        newIncident.recommendations = await generateEmergencyDirectives(newIncident, gates);
        await db.addIncident(newIncident);

        // Lockdown logic based on location (e.g. if near Gate A)
        let targetGateToLock = '';
        if (location.toLowerCase().includes('gate a') || location.toLowerCase().includes('north')) {
          targetGateToLock = 'gate_a';
        } else if (location.toLowerCase().includes('gate c') || location.toLowerCase().includes('east')) {
          targetGateToLock = 'gate_c';
        } else if (location.toLowerCase().includes('gate e') || location.toLowerCase().includes('south')) {
          targetGateToLock = 'gate_e';
        } else if (location.toLowerCase().includes('gate g') || location.toLowerCase().includes('west')) {
          targetGateToLock = 'gate_g';
        }

        if (targetGateToLock) {
          await db.updateGateStatus(targetGateToLock, 'LOCKED');
        }

        // Set global system status to WARNING or EVACUATION based on severity
        const currentStatus = await db.getLatestStatus();
        const nextSystemStatus = severity === 'CRITICAL' ? 'EVACUATION' : 'WARNING';
        await db.addStatusLog(
          currentStatus?.occupancy || 18500,
          currentStatus?.weather_risk || 0.05,
          currentStatus?.weather_condition || 'Clear',
          currentStatus?.parking_utilization || 0.48,
          nextSystemStatus
        );

        // Auto-deploy nearby volunteers
        const volunteers = await db.getVolunteers();
        const availableVolunteers = volunteers.filter(v => v.status === 'IDLE');
        if (availableVolunteers.length > 0) {
          // Assign closest 3 volunteers to the incident location
          const toAssign = availableVolunteers.slice(0, 3);
          for (const vol of toAssign) {
            await db.updateVolunteerStatus(vol.id, 'DEPLOYED', `Assist at ${location} (${type})`);
          }
        }

        // Emit to frontend dashboard
        io.emit('INCIDENT_TRIGGERED', newIncident);
        io.emit('TELEMETRY_UPDATE', {
          gates: await db.getGates(),
          incidents: await db.getIncidents(),
          volunteers: await db.getVolunteers(),
          status: await db.getLatestStatus()
        });

        // Broadcast urgent safety alert to all mobile fan apps
        io.emit('PUSH_NOTIFICATION', {
          target: 'ALL',
          title: `EMERGENCY ALERT: ${type}`,
          body: `Emergency reported at ${location}. ${description}. Please stay calm and follow directional audio guides to exit.`,
          severity: 'CRITICAL',
          action: 'EVACUATE',
          lockdownGateId: targetGateToLock
        });
        break;
      }

      case 'RESOLVE_INCIDENT': {
        const { incidentId } = event.payload;
        await db.resolveIncident(incidentId);

        // Unlock gates that were locked
        const gates = await db.getGates();
        for (const gate of gates) {
          if (gate.status === 'LOCKED' || gate.status === 'REROUTED') {
            await db.updateGateStatus(gate.id, 'OPEN');
          }
        }

        // Reset volunteers to IDLE
        const volunteers = await db.getVolunteers();
        for (const vol of volunteers) {
          if (vol.status === 'DEPLOYED') {
            await db.updateVolunteerStatus(vol.id, 'IDLE');
          }
        }

        // Reset system status to normal
        const currentStatus = await db.getLatestStatus();
        await db.addStatusLog(
          currentStatus?.occupancy || 18500,
          currentStatus?.weather_risk || 0.05,
          currentStatus?.weather_condition || 'Clear',
          currentStatus?.parking_utilization || 0.48,
          'NORMAL'
        );

        io.emit('TELEMETRY_UPDATE', {
          gates: await db.getGates(),
          incidents: await db.getIncidents(),
          volunteers: await db.getVolunteers(),
          status: await db.getLatestStatus()
        });
        break;
      }

      case 'VOLUNTEER_GPS': {
        const { volunteerId, lat, lng } = event.payload;
        await db.updateVolunteerLocation(volunteerId, lat, lng);
        io.emit('TELEMETRY_UPDATE', {
          volunteers: await db.getVolunteers()
        });
        break;
      }

      case 'WEATHER_ALERT': {
        const { condition, riskScore } = event.payload;
        const currentStatus = await db.getLatestStatus();
        await db.addStatusLog(
          currentStatus?.occupancy || 18500,
          riskScore,
          condition,
          currentStatus?.parking_utilization || 0.48,
          currentStatus?.system_status || 'NORMAL'
        );

        io.emit('TELEMETRY_UPDATE', {
          status: await db.getLatestStatus()
        });

        if (riskScore > 0.6) {
          io.emit('PUSH_NOTIFICATION', {
            target: 'ALL',
            title: `Weather Risk Alert`,
            body: `Adverse weather alert: ${condition} warning. Cover sheds have been unlocked in East/West pavilions.`,
            severity: 'MEDIUM',
            action: 'INFO'
          });
        }
        break;
      }

      case 'MANUAL_OVERRIDE': {
        const { type, gateId, targetStatus } = event.payload;
        if (type === 'GATE_CONTROL') {
          await db.updateGateStatus(gateId, targetStatus);
          
          // Emit telemetry update
          io.emit('TELEMETRY_UPDATE', {
            gates: await db.getGates()
          });

          // Push notify users
          io.emit('PUSH_NOTIFICATION', {
            target: 'FAN_APP',
            title: `Gate Status Update`,
            body: `Gate ${gateId.toUpperCase().replace('_', ' ')} is now ${targetStatus}. Path navigation updated.`,
            severity: 'INFO',
            action: 'REROUTE'
          });
        }
        break;
      }

      default:
        console.warn(`[ORCHESTRATOR] Unhandled event type: ${event.type}`);
    }
  } catch (error) {
    console.error(`[ORCHESTRATOR] Error handling event ${event.type}:`, error);
  }
};
