import sqlite3 from 'sqlite3';
import path from 'path';

const dbPath = path.resolve(__dirname, '../../stadium.db');
const db = new sqlite3.Database(dbPath);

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

export const initDb = (): Promise<void> => {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      // Create tables
      db.run(`
        CREATE TABLE IF NOT EXISTS gates (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          capacity INTEGER NOT NULL,
          current_density REAL DEFAULT 0,
          status TEXT DEFAULT 'OPEN'
        )
      `);

      db.run(`
        CREATE TABLE IF NOT EXISTS incidents (
          id TEXT PRIMARY KEY,
          type TEXT NOT NULL,
          severity TEXT NOT NULL,
          location TEXT NOT NULL,
          status TEXT DEFAULT 'ACTIVE',
          detected_ts TEXT NOT NULL,
          description TEXT,
          ai_confidence REAL,
          recommendations TEXT
        )
      `);

      db.run(`
        CREATE TABLE IF NOT EXISTS volunteers (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          status TEXT DEFAULT 'IDLE',
          lat REAL,
          lng REAL,
          assigned_task TEXT
        )
      `);

      db.run(`
        CREATE TABLE IF NOT EXISTS status_log (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          timestamp TEXT NOT NULL,
          occupancy INTEGER DEFAULT 0,
          weather_risk REAL DEFAULT 0,
          weather_condition TEXT DEFAULT 'Clear',
          parking_utilization REAL DEFAULT 0,
          system_status TEXT DEFAULT 'NORMAL'
        )
      `);

      // Seed data if empty
      db.get("SELECT COUNT(*) as count FROM gates", (err, row: any) => {
        if (err) return reject(err);
        if (row.count === 0) {
          const gatesList = [
            { id: 'gate_a', name: 'Gate A (North Wing)', capacity: 15000, current_density: 0.15, status: 'OPEN' },
            { id: 'gate_b', name: 'Gate B (North-East)', capacity: 12000, current_density: 0.22, status: 'OPEN' },
            { id: 'gate_c', name: 'Gate C (East Pavilion)', capacity: 20000, current_density: 0.35, status: 'OPEN' },
            { id: 'gate_d', name: 'Gate D (South-East)', capacity: 10000, current_density: 0.18, status: 'OPEN' },
            { id: 'gate_e', name: 'Gate E (South Wing)', capacity: 15000, current_density: 0.08, status: 'OPEN' },
            { id: 'gate_f', name: 'Gate F (South-West)', capacity: 12000, current_density: 0.12, status: 'OPEN' },
            { id: 'gate_g', name: 'Gate G (West Pavilion)', capacity: 22000, current_density: 0.42, status: 'OPEN' },
            { id: 'gate_h', name: 'Gate H (North-West)', capacity: 10000, current_density: 0.28, status: 'OPEN' }
          ];
          const stmt = db.prepare("INSERT INTO gates (id, name, capacity, current_density, status) VALUES (?, ?, ?, ?, ?)");
          gatesList.forEach(g => stmt.run(g.id, g.name, g.capacity, g.current_density, g.status));
          stmt.finalize();
        }
      });

      db.get("SELECT COUNT(*) as count FROM volunteers", (err, row: any) => {
        if (err) return reject(err);
        if (row.count === 0) {
          const volunteersList = [
            { id: 'v1', name: 'Aarav Sharma', status: 'IDLE', lat: 28.5925, lng: 77.2685 },
            { id: 'v2', name: 'Priya Patel', status: 'IDLE', lat: 28.5930, lng: 77.2692 },
            { id: 'v3', name: 'Amit Verma', status: 'IDLE', lat: 28.5918, lng: 77.2678 },
            { id: 'v4', name: 'Sneha Reddy', status: 'IDLE', lat: 28.5940, lng: 77.2690 },
            { id: 'v5', name: 'Rahul Joshi', status: 'IDLE', lat: 28.5910, lng: 77.2680 },
            { id: 'v6', name: 'Neha Gupta', status: 'IDLE', lat: 28.5935, lng: 77.2670 },
            { id: 'v7', name: 'Vikram Singh', status: 'IDLE', lat: 28.5920, lng: 77.2700 },
            { id: 'v8', name: 'Ananya Das', status: 'IDLE', lat: 28.5928, lng: 77.2675 }
          ];
          const stmt = db.prepare("INSERT INTO volunteers (id, name, status, lat, lng) VALUES (?, ?, ?, ?, ?)");
          volunteersList.forEach(v => stmt.run(v.id, v.name, v.status, v.lat, v.lng));
          stmt.finalize();
        }
      });

      db.get("SELECT COUNT(*) as count FROM status_log", (err, row: any) => {
        if (err) return reject(err);
        if (row.count === 0) {
          db.run("INSERT INTO status_log (timestamp, occupancy, weather_risk, weather_condition, parking_utilization, system_status) VALUES (?, 18500, 0.05, 'Clear', 0.48, 'NORMAL')", [new Date().toISOString()]);
        }
        resolve();
      });
    });
  });
};

export const getGates = (): Promise<Gate[]> => {
  return new Promise((resolve, reject) => {
    db.all("SELECT * FROM gates", (err, rows) => {
      if (err) return reject(err);
      resolve(rows as Gate[]);
    });
  });
};

export const updateGateDensity = (id: string, density: number): Promise<void> => {
  return new Promise((resolve, reject) => {
    db.run("UPDATE gates SET current_density = ? WHERE id = ?", [density, id], (err) => {
      if (err) return reject(err);
      resolve();
    });
  });
};

export const updateGateStatus = (id: string, status: 'OPEN' | 'CLOSED' | 'LOCKED' | 'REROUTED'): Promise<void> => {
  return new Promise((resolve, reject) => {
    db.run("UPDATE gates SET status = ? WHERE id = ?", [status, id], (err) => {
      if (err) return reject(err);
      resolve();
    });
  });
};

export const getIncidents = (): Promise<Incident[]> => {
  return new Promise((resolve, reject) => {
    db.all("SELECT * FROM incidents ORDER BY detected_ts DESC", (err, rows) => {
      if (err) return reject(err);
      resolve(rows as Incident[]);
    });
  });
};

export const addIncident = (incident: Incident): Promise<void> => {
  return new Promise((resolve, reject) => {
    db.run(
      "INSERT INTO incidents (id, type, severity, location, status, detected_ts, description, ai_confidence, recommendations) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [
        incident.id,
        incident.type,
        incident.severity,
        incident.location,
        incident.status,
        incident.detected_ts,
        incident.description,
        incident.ai_confidence,
        incident.recommendations
      ],
      (err) => {
        if (err) return reject(err);
        resolve();
      }
    );
  });
};

export const resolveIncident = (id: string): Promise<void> => {
  return new Promise((resolve, reject) => {
    db.run("UPDATE incidents SET status = 'RESOLVED' WHERE id = ?", [id], (err) => {
      if (err) return reject(err);
      resolve();
    });
  });
};

export const getVolunteers = (): Promise<Volunteer[]> => {
  return new Promise((resolve, reject) => {
    db.all("SELECT * FROM volunteers", (err, rows) => {
      if (err) return reject(err);
      resolve(rows as Volunteer[]);
    });
  });
};

export const updateVolunteerLocation = (id: string, lat: number, lng: number): Promise<void> => {
  return new Promise((resolve, reject) => {
    db.run("UPDATE volunteers SET lat = ?, lng = ? WHERE id = ?", [lat, lng, id], (err) => {
      if (err) return reject(err);
      resolve();
    });
  });
};

export const updateVolunteerStatus = (id: string, status: 'IDLE' | 'DEPLOYED' | 'OFFLINE', assigned_task?: string): Promise<void> => {
  return new Promise((resolve, reject) => {
    db.run("UPDATE volunteers SET status = ?, assigned_task = ? WHERE id = ?", [status, assigned_task || null, id], (err) => {
      if (err) return reject(err);
      resolve();
    });
  });
};

export const getLatestStatus = (): Promise<any> => {
  return new Promise((resolve, reject) => {
    db.get("SELECT * FROM status_log ORDER BY id DESC LIMIT 1", (err, row) => {
      if (err) return reject(err);
      resolve(row);
    });
  });
};

export const addStatusLog = (occupancy: number, weather_risk: number, weather_condition: string, parking_utilization: number, system_status: string): Promise<void> => {
  return new Promise((resolve, reject) => {
    db.run(
      "INSERT INTO status_log (timestamp, occupancy, weather_risk, weather_condition, parking_utilization, system_status) VALUES (?, ?, ?, ?, ?, ?)",
      [new Date().toISOString(), occupancy, weather_risk, weather_condition, parking_utilization, system_status],
      (err) => {
        if (err) return reject(err);
        resolve();
      }
    );
  });
};
