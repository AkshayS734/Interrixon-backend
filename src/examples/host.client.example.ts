/**
 * Host Socket.IO Client Example
 *
 * Demonstrates host lifecycle control over a poll:
 * 1. Connect to Socket.IO server
 * 2. Authenticate as host using hostKey
 * 3. Open poll (enable voting for participants)
 * 4. Close poll (disable voting and finalize results)
 *
 * Usage:
 *   POLL_CODE=ABC123 HOST_KEY=XXXXX ts-node src/examples/host.client.example.ts
 *
 * To get POLL_CODE and HOST_KEY:
 *   1. Create a poll via REST API (POST /polls)
 *   2. Response will include poll code and hostKey
 *
 * Prerequisites:
 *   - Server running (npm run dev)
 *   - Poll created and code + hostKey available
 */

import io from 'socket.io-client';

// Configuration
const SERVER_URL = process.env.SERVER_URL || 'http://localhost:4000/polls';
const POLL_CODE = process.env.POLL_CODE;
const HOST_KEY = process.env.HOST_KEY;

if (!POLL_CODE || !HOST_KEY) {
  console.error('POLL_CODE and HOST_KEY env vars are required');
  console.error('Usage: POLL_CODE=ABC123 HOST_KEY=XXXXX ts-node src/examples/host.client.example.ts');
  process.exit(1);
}

console.log(`Host connecting to ${SERVER_URL}, poll: ${POLL_CODE}\n`);

const socket = io(SERVER_URL, {
  transports: ['websocket'],
});

// Emit and log helper for readability
function emitAndLog(event: string, payload?: unknown) {
  console.log(`  → ${event}`, payload ? JSON.stringify(payload).slice(0, 80) : '');
  socket.emit(event, payload, (ack: unknown) => {
    console.log(`  ← ${event} ack:`, ack);
  });
}

// Connection and auth
socket.on('connect', () => {
  console.log(`Connected [${socket.id}]`);
  emitAndLog('host_join', { code: POLL_CODE, hostKey: HOST_KEY });
  // Open poll after connection established
  setTimeout(() => emitAndLog('host_open_poll'), 1000);
});

// Lifecycle events
socket.on('poll_opened', () => {
  console.log('poll_opened');
  // Host opens poll; voting now enabled for participants
  // Close poll after 20s
  setTimeout(() => emitAndLog('host_close_poll'), 20000);
});

socket.on('poll_closed', () => {
  console.log('poll_closed');
  // Host closes poll; voting disabled
  console.log('\nPoll lifecycle demo completed');
  setTimeout(() => {
    console.log('Closing host connection');
    socket.close();
    process.exit(0);
  }, 1000);
});

socket.on('results_finalized', () => {
  console.log('results_finalized');
  // Final results broadcast to all participants
});

socket.on('error', (err: unknown) => {
  console.error('Host socket error:', err);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nClosing host socket');
  socket.close();
  process.exit(0);
});
