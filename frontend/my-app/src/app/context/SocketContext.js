"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { io } from "socket.io-client";

// Create Context
const SocketContext = createContext(null);

// Custom hook
export const useSocket = () => {
  return useContext(SocketContext);
};

// Provider
export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    // Connect to backend socket
    const newSocket = io(process.env.NEXT_PUBLIC_API_URL, {
      transports: ["websocket"],
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, []);

  return (
    <SocketContext.Provider value={socket}>
      {children}
    </SocketContext.Provider>
  );
};
