import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Register from './pages/Register';
import Login from './pages/Login';
import DonorDashboard from './pages/DonorDashboard';
import VolunteerDashboard from './pages/VolunteerDashboard';
import NgoDashboard from './pages/NgoDashboard';
import ProtectedRoute from './components/ProtectedRoute'; 

// Import your global socket provider
import { SocketProvider } from './context/SocketContext'; 

function App() {
  return (
    <SocketProvider>
      <Router>
        <Routes>
          {/* Default redirect to login */}
          <Route path="/" element={<Navigate to="/login" replace />} />
          
          <Route path="/register" element={<Register />} />
          <Route path="/login" element={<Login />} />

          {/* --- PROTECTED ROUTES --- */}
          <Route 
            path="/donor-dashboard" 
            element={
              <ProtectedRoute allowedRole="donor">
                <DonorDashboard />
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/volunteer-dashboard" 
            element={
              <ProtectedRoute allowedRole="volunteer">
                <VolunteerDashboard />
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/ngo-dashboard" 
            element={
              <ProtectedRoute allowedRole="ngo">
                <NgoDashboard />
              </ProtectedRoute>
            } 
          />
        </Routes>
      </Router>
    </SocketProvider>
  );
}

export default App;