# Interrixon Backend - Real-time Polling Platform

Production-quality Node.js + TypeScript backend for Interrixon, a real-time live polling platform with Socket.IO integration.

## Tech Stack

- **Node.js** + **TypeScript**
- **Fastify** (modular architecture)
- **Socket.IO** (real-time communication)
- **MongoDB** with **Mongoose**
- **Schema-first validation** (Fastify JSON Schema)
- Clean separation: routes → controllers → services → models

## Project Structure

```
src/
├── app.ts                      # Fastify app configuration
├── server.ts                   # Server entry point
├── config/
│   └── db.ts                   # MongoDB connection
└── modules/
    └── poll/
        ├── poll.model.ts       # Mongoose schema + model
        ├── poll.schema.ts      # Fastify JSON schemas
        ├── poll.service.ts     # Business logic & lifecycle
        ├── poll.controller.ts  # Request handling
        └── poll.routes.ts      # Route registration
```

## Features Implemented

###  Phase 1 - Core Poll Lifecycle

**Poll Domain Model**
- Poll types: `SINGLE_CHOICE`, `MULTI_CHOICE`, `RATING`, `TEXT`
- Poll status: `CREATED` → `LIVE` → `CLOSED`
- Unique 6-character join codes (e.g., "A7B2C9")
- Validation for choice-based polls (minimum 2 options)

**Lifecycle Enforcement**
- Polls start in `CREATED` state
- Valid transitions: `CREATED → LIVE → CLOSED` only
- Poll structure becomes immutable once `LIVE`

**API Endpoints**
- `POST /polls` - Create a new poll
- `GET /polls/:code` - Fetch poll by join code
- `PATCH /polls/:code/status` - Transition poll status

###  Phase 2 - Real-time Voting & Aggregation

**Voting System**
- No individual vote documents (aggregated counts only)
- One vote per socket connection
- Vote validation based on poll type
- Votes only allowed when poll is LIVE

**Socket.IO Integration**
- `/polls` namespace for real-time events
- Room per poll code
- Real-time result broadcasting

**Events**
- **Inbound**: `join_poll`, `submit_vote`, `get_results`
- **Outbound**: `poll_joined`, `vote_accepted`, `results_updated`, `error`

**Vote Aggregation**
- SINGLE/MULTI_CHOICE: Counts per option with percentages
- RATING: Average, sum, count
- TEXT: Capped array (max 100 responses)

## Setup
.env with your configuration
MONGO_URI=mongodb://localhost:27017/interrixon
PORT=4000
CORS_ORIGIN=*
```

### Development

```bash
# Start development server with hot reload
npm run dev
```

Server will start at:
- HTTP: `http://localhost:4000`
- WebSocket: `ws://localhost:4000/pollsm install

# Create .env file
cp .env.example .env

# Update MONGO_URI in .env
MONGO_URI=mongodb://localhost:27017/interrixon
PORT=4000
```

### Development

```bash
# Start development server with hot reload
npm run dev
```

### Production

```bash
# Build TypeScript
npm run build

# Start production server
npm start
```

## API Documentation

### Create Poll

**POST** `/polls`

**Request Body:**
```json
{
  "title": "Favorite Programming Language?",
  "description": "Vote for your favorite language",
  "type": "SINGLE_CHOICE",
  "options": [
    { "id": "1", "text": "JavaScript" },
    { "id": "2", "text": "TypeScript" },
    { "id": "3", "text": "Python" }
  ]
}
```

**Response (201):**
```json
{
  "id": "507f1f77bcf86cd799439011",
  "title": "Favorite Programming Language?",
  "description": "Vote for your favorite language",
  "type": "SINGLE_CHOICE",
  "options": [
    { "id": "1", "text": "JavaScript" },
    { "id": "2", "text": "TypeScript" },
    { "id": "3", "text": "Python" }
  ],
  "status": "CREATED",
  "code": "A7B2C9",
  "createdAt": "2026-01-16T10:00:00.000Z",
  "updatedAt": "2026-01-16T10:00:00.000Z"
}
```

### Get Poll by Code

**GET** `/polls/:code`

**Example:** `GET /polls/A7B2C9`

**Response (200):**
```json
{
  "id": "507f1f77bcf86cd799439011",
  "title": "Favorite Programming Language?",
  "type": "SINGLE_CHOICE",
  "options": [...],
  "status": "CREATED",
  "code": "A7B2C9",
  "createdAt": "2026-01-16T10:00:00.000Z",
  "updatedAt": "2026-01-16T10:00:00.000Z"
}
```

**Response (404):**
```json
{
  "statusCode": 404,
  "error": "Not Found",
  "message": "Poll with code 'INVALID' not found"
}
```

## Socket.IO Real-time API

### Connect to Server
```javascript
import { io } from 'socket.io-client';

const socket = io('http://localhost:4000/polls', {
  transports: ['websocket', 'polling']
});
```

### Join Poll
```javascript
socket.emit('join_poll', { code: 'ABC123' }, (response) => {
  if (response.success) {
    console.log('Poll:', response.data.poll);
    console.log('Results:', response.data.results);
  }
});
```

### Submit Vote

**Single Choice:**
```javascript
socket.emit('submit_vote', {
  vote: {
    type: 'SINGLE_CHOICE',
    optionId: '1'
  }
}, (response) => {
  console.log('Vote accepted:', response.success);
});
```

**Multi Choice:**
```javascript
socket.emit('submit_vote', {
  vote: {
    type: 'MULTI_CHOICE',
    optionIds: ['1', '2', '3']
  }
});
```

**Rating:**
```javascript
socket.emit('submit_vote', {
  vote: {
    type: 'RATING',
    rating: 5  // 1-10
  }
});
```

**Text:**
```javascript
socket.emit('submit_vote', {
  vote: {
    type: 'TEXT',
    text: 'This is my response'
  }
});
```

### Listen for Events
```javascript
// Poll joined
socket.on('poll_joined', (data) => {
  console.log('Joined:', data.poll.title);
});

// Vote accepted
socket.on('vote_accepted', (data) => {
  console.log('Your vote was recorded');
});

// Results updated (broadcast to all in room)
socket.on('results_updated', (data) => {
  console.log('New results:', data.results);
  // Update UI with latest vote counts
});

// Errors
socket.on('error', (error) => {
  console.error('Error:', error.message);
});
```

## Quick Test

Run the automated test script:
```bash
./test-phase2.sh
```

Or test Socket.IO client:
```bash
# 1. Create a poll and make it LIVE
# 2. Run the Socket.IO test
POLL_CODE=ABC123 npx ts-node src/examples/socket.client.example.ts
```

## Architecture Highlights

### Service Layer (`poll.service.ts`)

- **Lifecycle enforcement**: Validates status transitions
- **Unique code generation**: Uses nanoid with collision detection
- **Validation**: Type-specific option validation
- **Immutability**: Prevents modifications after going LIVE
- **Error handling**: Custom domain errors

### Controller Layer (`poll.controller.ts`)

- **Zero business logic**: Pure request/response handling
- **Error mapping**: Translates domain errors to HTTP responses
- **Type safety**: Full TypeScript integration

### Schema Validation (`poll.schema.ts`)

- **Fastify JSON Schema**: Request/response validation
- **Type generation**: TypeScript types derived from schemas
- **Documentation**: Auto-generated API docs

## Domain Errors

- `PollNotFoundError` → 404
- `InvalidPollDataError` → 400
- `InvalidPollTransitionError` → 400
- `PollImmutableError` → 400

**Voting Errors:**
- `PollNotLiveError` - Poll must be LIVE to vote
- `DuplicateVoteError` - One vote per socket
- `InvalidVoteError` - Validation failures

## Documentation

- **[README.md](README.md)** - Main documentation (this file)
- **[QUICKSTART.md](QUICKSTART.md)** - Quick start guide
- **[PHASE2_IMPLEMENTATION.md](PHASE2_IMPLEMENTATION.md)** - Phase 2 details
- **[IMPLEMENTATION_SUMMARY.md](IMPLEMENTATION_SUMMARY.md)** - Phase 1 summary

## Next Steps (Phase 3)

- [ ] Authentication & user accounts
- [ ] Anonymous participant tracking
- [ ] Vote history & analytics
- [ ] Redis adapter for horizontal scaling
- [ ] Poll templates & duplication
- [ ] Scheduled polls & time limits

## License

ISC
