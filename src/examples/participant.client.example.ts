/**
 * Participant Socket.IO Client Example
 *
 * Demonstrates real-time participation in a poll:
 * 1. Connect to Socket.IO server
 * 2. Join a poll via code
 * 3. Submit a vote based on poll type (supports all types)
 * 4. Receive and display live result updates
 * 5. Attempt duplicate vote (should be rejected)
 *
 * Usage:
 *   POLL_CODE=ABC123 ts-node src/examples/participant.client.example.ts
 *
 * Prerequisites:
 *   - Server running (npm run dev)
 *   - Poll exists with code POLL_CODE
 *   - Poll is in LIVE status (host has opened it)
 */

import io from 'socket.io-client';
import { VotePayload } from '../modules/poll/vote.service';

// Configuration
const SERVER_URL = process.env.SERVER_URL || 'http://localhost:4000/polls';
const POLL_CODE = process.env.POLL_CODE;

if (!POLL_CODE) {
  console.error('POLL_CODE env var is required');
  console.error('Usage: POLL_CODE=ABC123 ts-node src/examples/participant.client.example.ts');
  process.exit(1);
}

console.log(`Participant connecting to ${SERVER_URL}, poll: ${POLL_CODE}\n`);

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

/**
 * Create vote payload based on poll type
 */
function submitVote(pollType: string, options: any[]): VotePayload {
  switch (pollType) {
    case 'SINGLE_CHOICE':
      return {
        type: 'SINGLE_CHOICE',
        optionId: options[0].id,
      } as VotePayload;

    case 'MULTI_CHOICE':
      return {
        type: 'MULTI_CHOICE',
        optionIds: options.slice(0, Math.min(2, options.length)).map(o => o.id),
      } as VotePayload;

    case 'RATING':
      return {
        type: 'RATING',
        rating: 5,
      } as VotePayload;

    case 'TEXT':
      return {
        type: 'TEXT',
        text: 'Great poll! Test response from participant example.',
      } as VotePayload;

    default:
      throw new Error(`Unknown poll type: ${pollType}`);
  }
}

// Connection
socket.on('connect', () => {
  console.log(`Connected [${socket.id}]`);
  emitAndLog('join_poll', { code: POLL_CODE });
});

// Participant events
socket.on('poll_joined', (data: any) => {
  console.log('Joined poll');
  const pollData = data;
  const pollType = pollData.poll.type;

  console.log(`\nPoll: ${pollData.poll.title}`);
  console.log(`   Type: ${pollType}`);
  console.log(`   Status: ${pollData.poll.status}`);
  if (pollData.poll.options.length > 0) {
    console.log(`   Options: ${pollData.poll.options.map((o: any) => o.text).join(', ')}`);
  }

  // Submit vote after 2s to allow host to open poll
  setTimeout(() => {
    const vote = submitVote(pollType, pollData.poll.options);
    console.log(`\nSubmitting ${pollType} vote...`);
    emitAndLog('submit_vote', { vote });

    // Attempt duplicate vote after 3s (should fail)
    setTimeout(() => {
      const duplicateVote = submitVote(pollType, pollData.poll.options);
      console.log(`\nAttempting duplicate vote (should be rejected)...`);
      emitAndLog('submit_vote', { vote: duplicateVote });

      // Cleanup after 2s
      setTimeout(() => {
        console.log('\nClosing participant connection');
        socket.close();
        process.exit(0);
      }, 2000);
    }, 3000);
  }, 2000);
});

socket.on('vote_accepted', () => {
  console.log('✓ Vote accepted');
});

socket.on('results_updated', () => {
  console.log('Results updated');
});

socket.on('poll_opened', () => {
  console.log('Poll opened (voting enabled)');
});

socket.on('poll_closed', () => {
  console.log('Poll closed (voting disabled)');
});

socket.on('results_finalized', () => {
  console.log('Results finalized');
});

socket.on('error', (err: unknown) => {
  console.error('Error:', err);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nClosing participant socket');
  socket.close();
  process.exit(0);
});
