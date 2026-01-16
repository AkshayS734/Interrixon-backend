# Real-Time Polling System — Examples Guide

## Overview

The `examples/` folder contains two focused Socket.IO client examples demonstrating the core use cases:
1. **Host** — Poll lifecycle management (open/close voting)
2. **Participant** — Joining polls and submitting votes

## Examples Structure

```
examples/
  ├── host.client.example.ts          # Host lifecycle (join → open → close)
  ├── participant.client.example.ts   # Participant voting (join → vote → duplicate rejection)
  └── poll.examples.ts                # Server-side poll service examples
```

---

## Host Example

**File:** `src/examples/host.client.example.ts`

**Purpose:** Demonstrates host-only controls over a poll's lifecycle.

**Flow:**
1. Connect to Socket.IO server
2. Authenticate as host using `hostKey`
3. Open poll (enable voting for participants)
4. Close poll (disable voting, finalize results)

**Usage:**
```bash
# Create a poll first (returns code and hostKey)
curl -X POST http://localhost:4000/polls \
  -H "Content-Type: application/json" \
  -d '{
    "title": "What is your favorite language?",
    "type": "SINGLE_CHOICE",
    "options": [
      {"id": "1", "text": "TypeScript"},
      {"id": "2", "text": "Python"}
    ]
  }'

# Response includes code and hostKey
# Example: code = "ABC123", hostKey = "XXXXX"

# Run host example
POLL_CODE=ABC123 HOST_KEY=XXXXX npx ts-node src/examples/host.client.example.ts
```

**Events:**
- `host_join` — Authenticate and join poll room (emit)
- `host_open_poll` — Open poll, enable voting (emit)
- `host_close_poll` — Close poll, finalize results (emit)
- `poll_opened` — Poll is now live (receive)
- `poll_closed` — Poll is closed, voting disabled (receive)
- `results_finalized` — Final results broadcast (receive)

**Timeline:**
- T=0s: Connect & join
- T=1s: Open poll
- T=21s: Close poll & finalize
- T=22s: Exit

---

## Participant Example

**File:** `src/examples/participant.client.example.ts`

**Purpose:** Demonstrates participant voting behavior across all poll types.

**Flow:**
1. Connect to Socket.IO server
2. Join poll by code
3. Receive poll metadata and current results
4. Submit vote (auto-selects based on poll type)
5. Attempt duplicate vote (rejected)
6. Receive result updates and lifecycle events

**Supported Vote Types:**
- **SINGLE_CHOICE** — Select one option
- **MULTI_CHOICE** — Select multiple options
- **RATING** — Submit numeric rating (1-10)
- **TEXT** — Submit free-text response

**Usage:**
```bash
# Host opens a poll first, get POLL_CODE

# Run participant example
POLL_CODE=ABC123 npx ts-node src/examples/participant.client.example.ts
```

**Events:**
- `join_poll` — Join poll by code (emit)
- `submit_vote` — Submit vote (emit)
- `poll_joined` — Joined poll, received metadata (receive)
- `vote_accepted` — Vote recorded (receive)
- `results_updated` — Live result update (receive)
- `poll_opened` — Host opened poll (receive)
- `poll_closed` — Host closed poll (receive)
- `results_finalized` — Final results (receive)

**Timeline:**
- T=0s: Connect & join
- T=2s: Submit vote
- T=5s: Attempt duplicate (rejected)
- T=7s: Exit

---

## Testing Workflow

### Quick Manual Test (2 processes)

**Terminal 1 — Server:**
```bash
npm run dev
```

**Terminal 2 — Create Poll & Get Codes:**
```bash
curl -X POST http://localhost:4000/polls \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Best Backend Framework?",
    "type": "SINGLE_CHOICE",
    "options": [
      {"id": "1", "text": "Fastify"},
      {"id": "2", "text": "Express"},
      {"id": "3", "text": "Other"}
    ]
  }' | jq '.code, .hostKey'
```

**Terminal 2 — Run Host Example:**
```bash
POLL_CODE=<code> HOST_KEY=<hostKey> ts-node src/examples/host.client.example.ts
```

**Terminal 3 — Run Participant Example (while host is running):**
```bash
POLL_CODE=<code> ts-node src/examples/participant.client.example.ts
```

**Expected Output:**
- Host: Connects → Opens poll → Closes poll → Exits
- Participant: Connects → Joins → Votes → Duplicate rejected → Sees lifecycle events

---

## Server-Side Examples

**File:** `src/examples/poll.examples.ts`

Demonstrates direct poll service usage (for backend testing, not Socket.IO):
- Create polls (all types)
- Transition poll status
- List polls

**Usage:**
```bash
npm run dev  # Server must be running
# Then import/run exampleUsage() in code or shell
```

---

## Adding New Examples

When adding new Socket.IO examples:
1. **Keep host logic** in `host.client.example.ts`
2. **Keep participant logic** in `participant.client.example.ts`
3. **Do NOT create new example files** unless demonstrating a fundamentally different use case
4. **Update this guide** with new features/events

---

## Troubleshooting

### "Poll not found" error
- Ensure `POLL_CODE` is correct
- Poll must exist (create via REST API first)

### "Invalid host key" error
- Ensure `HOST_KEY` matches poll's hostKey
- Check that it was copied correctly from creation response

### "Poll is not live" error
- Participant tries to vote before host opens poll
- Wait for `poll_opened` event or manually run host example

### "Already voted" error
- Participant already submitted a vote
- Each participant can vote only once per poll

---

## Notes

- All examples use environment variables for configuration
- Examples are **single-instance** (one socket per process)
- Logs use emoji prefixes for easy scanning
- Examples automatically disconnect after completing their flow
- Press Ctrl+C to force exit at any time
