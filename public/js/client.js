// ═══════════════════════════════════════════════
// Fen-B'Aid - Client Application JavaScript
// ═══════════════════════════════════════════════════════

const socket = io();

// DOM Elements
const elements = {
  mainScreen: document.getElementById('mainScreen'),
  confirmScreen: document.getElementById('confirmScreen'),
  successScreen: document.getElementById('successScreen'),
  reportBtn: document.getElementById('reportBtn'),
  cancelBtn: document.getElementById('cancelBtn'),
  resetBtn: document.getElementById('resetBtn'),
  locationStatus: document.getElementById('locationStatus'),
  latDisplay: document.getElementById('latDisplay'),
  lngDisplay: document.getElementById('lngDisplay'),
  countdown: document.getElementById('countdown'),
  assignedHospital: document.getElementById('assignedHospital'),
  assignedPhone: document.getElementById('assignedPhone'),
  teamName: document.getElementById('teamName'),
  teamPhone: document.getElementById('teamPhone'),
  toastContainer: document.getElementById('toastContainer')
};

// State
let userLocation = { lat: 0, lng: 0 };
let countdownInterval = null;
let isConfirmed = false;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  getUserLocation();
  
  // Set up socket listener for confirmation
  socket.on('alert-sent', (data) => {
    console.log('Alert confirmed by server:', data);
  });
});

// Get User Location
function getUserLocation() {
  elements.locationStatus.textContent = 'Detecting your position...';
  
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        userLocation.lat = position.coords.latitude;
        userLocation.lng = position.coords.longitude;
        
        updateLocationDisplay();
        showToast('Location detected successfully!', 'success');
      },
      (error) => {
        console.warn('Geolocation error:', error.message);
        // Fallback to mock coordinates
        useFallbackLocation();
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      }
    );
  } else {
    useFallbackLocation();
  }
}

function useFallbackLocation() {
  console.log('Using fallback mock coordinates');
  userLocation.lat = 40.7128;  // NYC coordinates
  userLocation.lng = -74.0060;
  
  elements.locationStatus.textContent = 'Using estimated location';
  elements.locationStatus.style.color = '#F59E0B';
  
  updateLocationDisplay();
}

function updateLocationDisplay() {
  elements.latDisplay.textContent = userLocation.lat.toFixed(6);
  elements.lngDisplay.textContent = userLocation.lng.toFixed(6);
  elements.locationStatus.textContent = 'Location detected';
  elements.locationStatus.style.color = '#10B981';
}

// Report Button Click
elements.reportBtn.addEventListener('click', () => {
  showConfirmScreen();
});

// Cancel Button
elements.cancelBtn.addEventListener('click', () => {
  cancelAlert();
});

// Reset Button
elements.resetBtn.addEventListener('click', () => {
  resetApp();
});

// Show Confirmation Screen
function showConfirmScreen() {
  elements.mainScreen.classList.add('hidden');
  elements.confirmScreen.classList.remove('hidden');
  
  let count = 5;
  elements.countdown.textContent = count;
  
  countdownInterval = setInterval(() => {
    count--;
    elements.countdown.textContent = count;
    
    if (count <= 0) {
      clearInterval(countdownInterval);
      sendAlert();
    }
  }, 1000);
}

// Cancel Alert
function cancelAlert() {
  clearInterval(countdownInterval);
  elements.confirmScreen.classList.add('hidden');
  elements.mainScreen.classList.remove('hidden');
  showToast('Alert cancelled', 'info');
}

// Send Alert to Server
async function sendAlert() {
  try {
    const response = await fetch('/api/report-accident', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        latitude: userLocation.lat,
        longitude: userLocation.lng,
        userAgent: navigator.userAgent,
        timestamp: new Date().toISOString()
      })
    });
    
    const data = await response.json();
    
    if (data.success) {
      showSuccessScreen(data.alert);
      showToast('Alert sent successfully!', 'success');
    } else {
      showToast('Failed to send alert', 'error');
      elements.confirmScreen.classList.add('hidden');
      elements.mainScreen.classList.remove('hidden');
    }
  } catch (error) {
    console.error('Error sending alert:', error);
    showToast('Error sending alert', 'error');
    elements.confirmScreen.classList.add('hidden');
    elements.mainScreen.classList.remove('hidden');
  }
}

// Show Success Screen
function showSuccessScreen(alert) {
  elements.confirmScreen.classList.add('hidden');
  elements.successScreen.classList.remove('hidden');
  
  // Update team details
  elements.teamName.textContent = alert.assignedStation.name;
  elements.teamPhone.textContent = alert.assignedStation.phone;
  elements.assignedHospital.textContent = alert.assignedStation.name;
  elements.assignedPhone.textContent = alert.assignedStation.phone;
}

// Reset App
function resetApp() {
  elements.successScreen.classList.add('hidden');
  elements.mainScreen.classList.remove('hidden');
  getUserLocation();
}

// Toast Notification
function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = 'toast';
  if (type === 'success') toast.style.background = '#16A34A';
  if (type === 'error') toast.style.background = '#DC2626';
  if (type === 'info') toast.style.background = '#2563EB';
  toast.textContent = message;
  elements.toastContainer.appendChild(toast);
  
  setTimeout(() => {
    toast.remove();
  }, 3000);
}