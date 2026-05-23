# Smart Stadium Crowd Intelligence & Unified Emergency Command System

An enterprise-grade, real-time command-and-control platform designed for cricket stadiums and mega-events to solve crowd congestion, security threat detection, emergency coordination, and dynamic routing workflows.

## 🚀 Key Features

1. **Live Digital Twin**: Real-time spatial map visualization of gates, volunteers, active incidents, and evacuations utilizing pure SVG and GPS scaling.
2. **Dynamic Flow Orchestration**: Simulated fan scans update gate densities. If a gate bottlenecks or is locked, routing directions instantly adapt.
3. **Emergency SOP Engine**: Automated rule-based routines that trigger gate lockdowns, volunteer dispatches, and emergency alerts.
4. **Gemini AI Integration**: Uses the Gemini API to analyze stadium operations and draft live incident-response action directives.
5. **Mobile Companion App Viewport**: Integrated side-by-side simulator demonstrating live dynamic route rerouting, translation (English, Hindi, Tamil), high-contrast accessibility mode, and TTS audio voice alerts.
6. **Stateless Backend**: Express + Socket.io Server orchestrating events.

---

## 🛠️ Technology Stack
* **Frontend**: React (Vite), Tailwind CSS, Lucide icons, WebSockets (Socket.io-client)
* **Backend**: Node.js, Express, TypeScript, SQLite3 (seeded local database)
* **AI/ML**: Google Gemini API Integration (`gemini-1.5-flash`)
* **Infrastructure**: Docker, Docker Compose

---

## 📂 Project Structure
```
/stadium-command-system
├── docker-compose.yml
├── backend/
│   ├── src/
│   │   ├── index.ts          # Main entry (server + telemetry simulator)
│   │   ├── db/               # SQLite schemas and seeds
│   │   ├── orchestrator/     # State machine event router
│   │   ├── ai/               # Gemini AI integration
│   │   └── routes/           # REST APIs
│   ├── package.json
│   └── tsconfig.json
└── frontend/
    ├── src/
    │   ├── components/       # StadiumMap, CommandPanel, IncidentConsole, MobileAppMockup
    │   ├── context/          # Socket.io connection state
    │   ├── App.tsx           # Dashboard shell
    │   └── main.tsx          # React mounter
    ├── package.json
    └── tailwind.config.js
```

---

## ⚙️ Running Locally

### Prerequisites
* [Node.js](https://nodejs.org/) v20+ installed
* OR [Docker Desktop](https://www.docker.com/)

### Method 1: Local Terminal (Recommended for quick testing)

1. **Install and Start Backend**:
   ```bash
   cd backend
   npm install
   npm run dev
   ```
   *Note: Ensure the PORT is configured to 5000 in your terminal.*

2. **Install and Start Frontend**:
   Open a separate terminal window:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Vite will host the frontend on `http://localhost:3000`.

### Method 2: Docker Compose
Build and spin up the containers in one command:
```bash
docker-compose up --build
```
Open `http://localhost:3000` in your web browser.

---

## ♿ Accessibility & Privacy Features
* **Multilingual UI**: Instantly translates the fan app between English, Hindi, and Tamil.
* **Text-To-Speech (TTS)**: Synthesizes spoken voice alerts on the phone during critical alarms.
* **High Contrast mode**: Adapts text for visual accessibility.
* **Privacy-First heatmaps**: Visualizes aggregated density statistics without collecting face biometric scans.
