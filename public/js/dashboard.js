// ═══════════════════════════════════════════════
// Fen-B'Aid - Dashboard JavaScript
// ═══════════════════════════════════════════════

const socket = io();

// Initialize Map
let map = null;
let markers = {};
let selectedAlert = null;

// DOM Elements
const elements = {
  alertsList: document.getElementById('alertsList'),
  totalAlerts: document.getElementById('totalAlerts'),
  dispatchedCount: document.getElementById('dispatchedCount'),
  alertModal: document.getElementById('alertModal'),
  modalAlertId: document.getElementById('modalAlertId'),
  modalTime: document.getElementById('modalTime'),
  modalLocation: document.getElementById('modalLocation'),
  modalTeam: document.getElementById('modalTeam'),
  modalPhone: document.getElementById('modalPhone'),
  dispatchToggle: document.getElementById('dispatchToggle'),
  dispatchStatus: document.getElementById('dispatchStatus'),
  closeModal: document.getElementById('closeModal')
};

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  initMap();
  loadAlerts();
  
  // Socket listeners
  socket.on('new-alert', (alert) => {
    addAlertToList(alert);
    addMarkerToMap(alert);
    playAlertSound();
  });
  
  socket.on('alert-updated', (alert) => {
    updateAlertInList(alert);
    updateMarkerStatus(alert);
  });
  
  // Modal listeners
  elements.closeModal.addEventListener('click', closeModal);
  elements.alertModal.addEventListener('click', (e) => {
    if (e.target === elements.alertModal) closeModal();
  });
  
  elements.dispatchToggle.addEventListener('change', toggleDispatch);
});

// Initialize Leaflet Map
function initMap() {
  // Default center (NYC)
  const defaultCenter = [40.7128, -74.0060];
  
  map = L.map('map').setView(defaultCenter, 13);
  
  // Add OpenStreetMap tile layer
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map);
  
  // Add some mock station markers
  const stations = [
    { name: 'City General Hospital', lat: 40.7589, lng: -73.9851, type: 'hospital' },
    { name: 'Central Police Station', lat: 40.7614, lng: -73.9776, type: 'police' },
    { name: "St. Mary's Medical Center", lat: 40.7549, lng: -73.9840, type: 'hospital' }
  ];
  
  stations.forEach(station => {
    const icon = L.divIcon({
      className: 'station-marker',
      html: `<div style="background: ${station.type === 'hospital' ? '#16A34A' : '#2563EB'}; color: white; padding: 5px 10px; border-radius: 20px; font-size: 12px; font-weight: bold; white-space: nowrap; box-shadow: 0 2px 5px rgba(0,0,0,0.3);">
              <i class="fas fa-${station.type === 'hospital' ? 'hospital' : 'shield-alt'}"></i> ${station.name}
              </div>`,
      iconSize: [150, 30],
      iconAnchor: [75, 15]
    });
    
    L.marker([station.lat, station.lng], { icon: icon })
      .addTo(map)
      .bindPopup(`<b>${station.name}</b><br>Type: ${station.type}`);
  });
}

// Load Existing Alerts
async function loadAlerts() {
  try {
    const response = await fetch('/api/alerts');
    const alerts = await response.json();
    
    updateStats(alerts);
    
    alerts.forEach(alert => {
      addAlertToList(alert);
      if (!alert.resolved) {
        addMarkerToMap(alert);
      }
    });
  } catch (error) {
    console.error('Error loading alerts:', error);
  }
}

// Add Alert to Sidebar List
function addAlertToList(alert) {
  // Remove "no alerts" message if exists
  const noAlerts = document.querySelector('.no-alerts');
  if (noAlerts) noAlerts.remove();
  
  const card = document.createElement('div');
  card.className = `alert-card ${alert.status === 'dispatched' ? 'dispatched' : ''}`;
  card.id = `alert-card-${alert.id}`;
  card.innerHTML = `
    <div class="alert-card-header">
      <span class="alert-id">#${alert.id}</span>
      <span class="status-badge ${alert.status}">${alert.status === 'dispatched' ? 'DISPATCHED' : 'PENDING'}</span>
    </div>
    <div class="alert-location">
      <i class="fas fa-map-marker-alt"></i>
      ${alert.victimLocation.lat.toFixed(4)}, ${alert.victimLocation.lng.toFixed(4)}
    </div>
    <div class="alert-team">
      <i class="fas fa-ambulance"></i>
      ${alert.assignedStation.name}
    </div>
    <div class="alert-time">${formatTime(alert.createdAt)}</div>
  `;
  
  card.addEventListener('click', () => openModal(alert));
  elements.alertsList.insertBefore(card, elements.alertsList.firstChild);
  updateStats();
}

// Update Alert in List
function updateAlertInList(alert) {
  const card = document.getElementById(`alert-card-${alert.id}`);
  if (card) {
    card.className = `alert-card dispatched`;
    card.querySelector('.status-badge').className = 'status-badge dispatched';
    card.querySelector('.status-badge').textContent = 'DISPATCHED';
  }
}

// Add Marker to Map
function addMarkerToMap(alert) {
  if (map && alert.victimLocation) {
    const markerContent = `
      <div style="background: #DC2626; color: white; padding: 8px 16px; border-radius: 25px; font-weight: bold; box-shadow: 0 4px 10px rgba(0,0,0,0.3);">
        <i class="fas fa-exclamation-triangle"></i> Alert #${alert.id}
      </div>
    `;
    
    const icon = L.divIcon({
      className: 'custom-emergency-marker',
      html: markerContent,
      iconSize: [120, 40],
      iconAnchor: [60, 20]
    });
    
    const marker = L.marker(
      [alert.victimLocation.lat, alert.victimLocation.lng],
      { icon: icon }
    ).addTo(map);
    
    marker.bindPopup(`
      <b style="color: #DC2626;">🚨 EMERGENCY ALERT #${alert.id}</b><br>
      <b>Victim Location:</b><br>
      ${alert.victimLocation.lat.toFixed(6)}, ${alert.victimLocation.lng.toFixed(6)}<br>
      <b>Assigned:</b> ${alert.assignedStation.name}<br>
      <b>Time:</b> ${formatTime(alert.createdAt)}
    `);
    
    marker.openPopup();
    markers[alert.id] = marker;
    
    // Center map on new alert
    map.setView([alert.victimLocation.lat, alert.victimLocation.lng], 14);
  }
}

// Update Marker Status
function updateMarkerStatus(alert) {
  if (markers[alert.id]) {
    markers[alert.id].closePopup();
  }
}

// Open Modal
function openModal(alert) {
  selectedAlert = alert;
  
  elements.modalAlertId.textContent = alert.id;
  elements.modalTime.textContent = formatTime(alert.createdAt);
  elements.modalLocation.textContent = `${alert.victimLocation.lat.toFixed(6)}, ${alert.victimLocation.lng.toFixed(6)}`;
  elements.modalTeam.textContent = alert.assignedStation.name;
  elements.modalPhone.textContent = alert.assignedStation.phone;
  
  elements.dispatchToggle.checked = alert.status === 'dispatched';
  elements.dispatchStatus.textContent = alert.status === 'dispatched' ? 'Ambulance Dispatched' : 'Pending Response';
  elements.dispatchStatus.style.color = alert.status === 'dispatched' ? '#16A34A' : '#F59E0B';
  
  elements.alertModal.classList.remove('hidden');
}

// Close Modal
function closeModal() {
  elements.alertModal.classList.add('hidden');
  selectedAlert = null;
}

// Toggle Dispatch
async function toggleDispatch() {
  if (!selectedAlert) return;
  
  const isDispatched = elements.dispatchToggle.checked;
  
  try {
    const response = await fetch(`/api/alert/${selectedAlert.id}/dispatch`, {
      method: 'PUT'
    });
    
    const data = await response.json();
    
    if (data.success) {
      selectedAlert = data.alert;
      elements.dispatchStatus.textContent = isDispatched ? 'Ambulance Dispatched' : 'Pending Response';
      elements.dispatchStatus.style.color = isDispatched ? '#16A34A' : '#F59E0B';
    }
  } catch (error) {
    console.error('Error updating dispatch:', error);
    elements.dispatchToggle.checked = !isDispatched;
  }
}

// Update Stats
function updateStats(alerts = []) {
  const allAlerts = document.querySelectorAll('.alert-card');
  const dispatched = document.querySelectorAll('.alert-card.dispatched');
  
  elements.totalAlerts.textContent = allAlerts.length;
  elements.dispatchedCount.textContent = dispatched.length;
}

// Format Time
function formatTime(isoString) {
  const date = new Date(isoString);
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

// Play Alert Sound
function playAlertSound() {
  // Create simple beep sound using Web Audio API
  try {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillator.frequency.value = 880;
    oscillator.type = 'square';
    gainNode.gain.value = 0.1;
    
    oscillator.start();
    setTimeout(() => oscillator.stop(), 200);
  } catch (e) {
    console.log('Audio not supported');
  }
}