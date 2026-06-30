// src/services/api.js
import axios from 'axios';

// 🟢 NEW: Dynamically grab the URL from Vite's environment variables
// Falls back to localhost if the env variable isn't found
const API_BASE_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api`;

// ==========================================
// INTERCEPTOR (Crucial for JWT Auth)
// ==========================================
axios.interceptors.request.use((req) => {
  const token = localStorage.getItem('token'); 
  if (token) {
    req.headers.Authorization = `Bearer ${token}`;
  }
  return req;
});

// ==========================================
// 1. DONOR API CALLS
// ==========================================
export const submitDonation = async (donationData) => {
  try {
    const response = await axios.post(`${API_BASE_URL}/donations`, donationData);
    return response.data;
  } catch (error) {
    console.error("Error sending donation:", error);
    throw error;
  }
};

export const getDonations = async () => {
  try {
    const response = await axios.get(`${API_BASE_URL}/donations`);
    return response.data;
  } catch (error) {
    console.error("Error fetching donations:", error);
    throw error;
  }
};

export const deleteDonation = async (id) => {
  try {
    const response = await axios.delete(`${API_BASE_URL}/donations/${id}`);
    return response.data;
  } catch (error) {
    console.error("Error deleting donation:", error);
    throw error;
  }
};

// ==========================================
// 2. NGO API CALLS
// ==========================================
export const createNgoRequest = async (requestData) => {
  try {
    const response = await axios.post(`${API_BASE_URL}/requests`, requestData);
    return response.data;
  } catch (error) {
    console.error("Error creating request:", error);
    throw error;
  }
};

export const fetchMyRequests = async () => {
  try {
    const response = await axios.get(`${API_BASE_URL}/requests/my-requests`);
    return response.data;
  } catch (error) {
    console.error("Error fetching my requests:", error);
    throw error;
  }
};

export const fetchIncomingDeliveries = async () => {
  try {
    const response = await axios.get(`${API_BASE_URL}/donations/matched`);
    return response.data;
  } catch (error) {
    console.error("Error fetching incoming deliveries:", error);
    throw error;
  }
};

// ==========================================
// 3. VOLUNTEER API CALLS
// ==========================================
export const fetchMyAssignments = async () => {
  try {
    const response = await axios.get(`${API_BASE_URL}/assignments`);
    return response.data;
  } catch (error) {
    console.error("Error fetching assignments:", error);
    throw error;
  }
};

export const updateAssignmentStatus = async (id, newStatus) => {
  try {
    const response = await axios.patch(`${API_BASE_URL}/assignments/${id}`, { status: newStatus });
    return response.data;
  } catch (error) {
    console.error(`Error updating assignment to ${newStatus}:`, error);
    throw error;
  }
};

export const triggerMatching = async (donationId) => {
  try {
    const response = await axios.post(`${API_BASE_URL}/match/${donationId}`);
    return response.data;
  } catch (error) {
    console.error("Matching failed:", error);
    throw error;
  }
};

export const updateVolunteerStatus = async (statusData) => {
  try {
    const response = await axios.put(`${API_BASE_URL}/auth/update-location`, statusData);
    return response.data;
  } catch (error) {
    console.error("Failed to update status in database:", error);
    throw error;
  }
};