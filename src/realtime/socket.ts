import { Server as SocketIOServer } from 'socket.io';
import { Server as HttpServer } from 'http';
import { pollSocketHandler } from './poll.handler';
import { hostSocketHandler } from './host.handler';

export interface SocketData {
  pollCode?: string;
  hasVoted: boolean;
  isHost: boolean;
  hostKey?: string;
}

export function setupSocketIO(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: process.env.CORS_ORIGIN || '*',
      methods: ['GET', 'POST']
    },
    transports: ['websocket', 'polling']
  });

  // Create polls namespace
  const pollsNamespace = io.of('/polls');

  pollsNamespace.on('connection', (socket) => {
    // Initialize socket data
    socket.data = {
      pollCode: undefined,
      hasVoted: false,
      isHost: false,
      hostKey: undefined
    } as SocketData;

    // Register participant and host event handlers
    pollSocketHandler(pollsNamespace, socket);
    hostSocketHandler(pollsNamespace, socket);

    socket.on('disconnect', () => {
      // Cleanup: leave poll room if joined
      if (socket.data.pollCode) {
        socket.leave(socket.data.pollCode);
      }
    });
  });

  return io;
}
