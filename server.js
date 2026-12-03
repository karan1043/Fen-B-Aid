const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Mock Data - Emergency Stations
const emergencyStations = [
  {
    id: 1,
    name: "City General Hospital",
    type: "hospital",
    phone: "+1-555-0101",
    address: "123 Medical Ave, Downtown",
    lat: 40.7589,
    lng: -73.9851
  },
  {
    id: 2,
    name: "Central Police Station",
    type: "police",
    phone: "+1-555-0199",
    address: "456 Law Enforcement Blvd",
    lat: 40.7614,
    lng: -73.9776
  },
  {
    id: 3,
    name: "St. Mary's Medical Center",
    type: "hospital",
    phone: "+1-555-0102",
    address: "789 Healthcare Lane",
    lat: 40.7549,
    lng: -73.9840
  }
];

// In-memory storage for active alerts
let activeAlerts = [];
let alertIdCounter = 1;

// API Endpoint: Report Accident
app.post('/api/report-accident', (req, res) => {
  const { latitude, longitude, userAgent, timestamp } = req.body;
  
  // Simple distance check - just use the first station for demo
  // In production, you'd calculate actual distances
  const assignedStation = emergencyStations[0];
  
  const newAlert = {
    id: alertIdCounter++,
    victimLocation: { lat: latitude, lng: longitude },
    assignedStation: assignedStation,
    status: 'pending',
    createdAt: new Date(timestamp).toISOString(),
    resolved: false
  };
  
  activeAlerts.push(newAlert);
  
  console.log(`🚨 ALERT RECEIVED #${newAlert.id}: Location (${latitude}, ${longitude})`);
  console.log(`🏥 Assigned to: ${assignedStation.name} (${assignedStation.phone})`);
  
  // Broadcast to dashboard via Socket.io
  io.emit('new-alert', newAlert);
  
  res.json({ 
    success: true, 
    alert: newAlert,
    message: `Alert sent! ${assignedStation.name} has been notified.`
  });
});

// API Endpoint: Get all alerts (for dashboard)
app.get('/api/alerts', (req, res) => {
  res.json(activeAlerts);
});

// API Endpoint: Update alert status
app.put('/api/alert/:id/dispatch', (req, res) => {
  const alertId = parseInt(req.params.id);
  const alert = activeAlerts.find(a => a.id === alertId);
  
  if (alert) {
    alert.status = 'dispatched';
    alert.dispatchedAt = new Date().toISOString();
    io.emit('alert-updated', alert);
    res.json({ success: true, alert });
  } else {
    res.json({ success: false, message: 'Alert not found' });
  }
});

// API Endpoint: Get stations
app.get('/api/stations', (req, res) => {
  res.json(emergencyStations);
});

// Socket.io Connection
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
  
  socket.on('disconnect', () => {
    console.log('Client disconnected');
  });
});

// Start Server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`
  ╔═══════════════════════════════════════════╗
  ║     🚨 Fen-B'Aid Server Running 🚨        ║
  ╠═══════════════════════════════════════════╣
  ║  User App:     http://localhost:${PORT}       ║
  ║  Dashboard:   http://localhost:${PORT}/dashboard.html  ║
  ╚═══════════════════════════════════════════╝
  `);
});