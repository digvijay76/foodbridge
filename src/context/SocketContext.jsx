import React, { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';

// 1. Create the Context
const SocketContext = createContext();

// 2. Create a custom hook so any component can easily grab the socket
export const useSocket = () => useContext(SocketContext);

// 3. Create the Provider that will wrap our App
export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    // Grab the token to authenticate the socket connection
    const token = localStorage.getItem('token');
    if (!token) return;

    // Connect to the server (uses env variable for production, localhost for dev)
    const newSocket = io(import.meta.env.VITE_API_URL || 'http://localhost:5000', {
      auth: { token }
    });

    setSocket(newSocket);

    // Cleanup: close the socket when the user completely closes the app
    return () => newSocket.close();
  }, []);

  return (
    <SocketContext.Provider value={socket}>
      {children}
    </SocketContext.Provider>
  );
};