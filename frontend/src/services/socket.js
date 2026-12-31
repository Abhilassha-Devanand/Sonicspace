import { io } from 'socket.io-client';
import { SOCKET_URL } from '../utils/constants.js';

let socketInstance = null;

export function connectSocket(accessToken) {
  if (!accessToken) return null;

  if (socketInstance) {
    socketInstance.auth = { token: accessToken };
    if (!socketInstance.connected) {
      socketInstance.connect();
    }
    return socketInstance;
  }

  socketInstance = io(SOCKET_URL, {
    auth: { token: accessToken },
    withCredentials: true,
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 8000,
    transports: ['websocket', 'polling'],
  });

  return socketInstance;
}

export function getSocket() {
  return socketInstance;
}

export function updateSocketToken(accessToken) {
  if (socketInstance) {
    socketInstance.auth = { token: accessToken };
  }
}

export function disconnectSocket() {
  if (socketInstance) {
    socketInstance.removeAllListeners();
    socketInstance.disconnect();
    socketInstance = null;
  }
}
