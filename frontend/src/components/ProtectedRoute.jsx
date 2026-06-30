import React from 'react';
import { Navigate } from 'react-router-dom';

const ProtectedRoute = ({ children, allowedRole }) => {
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  // 1. Check if the user is logged in (has a token)
  if (!token) {
    return <Navigate to="/login" replace />;
  }

  // 2. Check if the user has the correct role for this specific dashboard
  if (allowedRole && user.role !== allowedRole) {
    // Redirect them to their own dashboard if they try to access the wrong one
    return <Navigate to={`/${user.role}-dashboard`} replace />;
  }

  // If both checks pass, render the dashboard
  return children;
};

export default ProtectedRoute;