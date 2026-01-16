import { Namespace, Socket } from 'socket.io';
import { pollService, InvalidPollTransitionError, HostAuthorizationError } from '../modules/poll/poll.service';
import { PollStatus } from '../modules/poll/poll.model';
import { pollResultsHelper } from '../modules/poll/poll.results';
import { SocketData } from './socket';

interface HostJoinPayload {
  code: string;
  hostKey: string;
}

type Ack = (response: { success: boolean; error?: string; code?: string; data?: any }) => void;

/**
 * Send error response to host via callback and socket event
 */
function respondError(socket: Socket, event: string, message: string, errorCode?: string, callback?: Ack) {
  if (callback) {
    callback({ success: false, error: message, code: errorCode });
  }

  socket.emit('error', { event, message, code: errorCode });
}

/**
 * Verify host session state and return socket data
 * Throws if not authenticated
 */
function getHostSession(socket: Socket): SocketData {
  const data = socket.data as SocketData;
  if (!data.isHost || !data.pollCode || !data.hostKey) {
    throw new Error('Host session not found');
  }
  return data;
}

export function hostSocketHandler(namespace: Namespace, socket: Socket) {
  /**
   * Host joins a poll room using hostKey
   */
  socket.on('host_join', async (payload: HostJoinPayload, callback?: Ack) => {
    try {
      const { code, hostKey } = (payload || {}) as HostJoinPayload;

      if (!code || typeof code !== 'string' || !hostKey || typeof hostKey !== 'string') {
        return respondError(socket, 'host_join', 'Poll code and hostKey are required', 'VALIDATION_ERROR', callback);
      }

      // Authenticate host
      const poll = await pollService.getPollForHost(code, hostKey);

      // Leave previous room if any
      if ((socket.data as SocketData).pollCode) {
        socket.leave((socket.data as SocketData).pollCode as string);
      }

      // Join poll room
      const roomName = poll.code;
      await socket.join(roomName);

      // Mark socket as host for this poll
      const socketData = socket.data as SocketData;
      socketData.pollCode = poll.code;
      socketData.hostKey = hostKey;
      socketData.isHost = true;
      socketData.hasVoted = false;

      const metadata = pollResultsHelper.toPollMetadata(poll);
      const results = pollResultsHelper.toPollResults(poll);

      if (callback) {
        callback({
          success: true,
          data: {
            poll: metadata,
            results
          }
        });
      }
    } catch (error) {
      let message = 'An unexpected error occurred';
      let errorCode = 'UNKNOWN_ERROR';

      if (error instanceof HostAuthorizationError) {
        message = error.message;
        errorCode = 'INVALID_HOST_KEY';
      } else if (error instanceof Error) {
        message = error.message;
      }

      respondError(socket, 'host_join', message, errorCode, callback);
    }
  });

  /**
   * Host opens poll (CREATED -> LIVE)
   * Voting is now enabled for participants
   */
  socket.on('host_open_poll', async (callback?: Ack) => {
    try {
      const data = getHostSession(socket);

      const poll = await pollService.transitionPollStatus(
        data.pollCode as string,
        PollStatus.LIVE,
        data.hostKey as string
      );

      const metadata = pollResultsHelper.toPollMetadata(poll);
      const results = pollResultsHelper.toPollResults(poll);

      if (callback) {
        callback({ success: true, data: { poll: metadata, results } });
      }

      // Broadcast poll_opened to all participants in room
      namespace.to(poll.code).emit('poll_opened', {
        poll: metadata,
        results
      });
    } catch (error) {
      let message = 'An unexpected error occurred';
      let errorCode = 'UNKNOWN_ERROR';

      if (error instanceof InvalidPollTransitionError) {
        message = error.message;
        errorCode = 'INVALID_TRANSITION';
      } else if (error instanceof HostAuthorizationError) {
        message = error.message;
        errorCode = 'INVALID_HOST_KEY';
      } else if (error instanceof Error && error.message === 'Host session not found') {
        message = error.message;
        errorCode = 'HOST_NOT_AUTHENTICATED';
      } else if (error instanceof Error) {
        message = error.message;
      }

      respondError(socket, 'host_open_poll', message, errorCode, callback);
    }
  });

  /**
   * Host closes poll (LIVE -> CLOSED) and finalizes results
   * Voting is now disabled for participants
   */
  socket.on('host_close_poll', async (callback?: Ack) => {
    try {
      const data = getHostSession(socket);

      const poll = await pollService.transitionPollStatus(
        data.pollCode as string,
        PollStatus.CLOSED,
        data.hostKey as string
      );

      const metadata = pollResultsHelper.toPollMetadata(poll);
      const results = pollResultsHelper.toPollResults(poll);

      if (callback) {
        callback({ success: true, data: { poll: metadata, results } });
      }

      // Broadcast poll_closed to all participants in room
      namespace.to(poll.code).emit('poll_closed', {
        poll: metadata,
        results
      });

      // Broadcast results_finalized to all participants in room
      namespace.to(poll.code).emit('results_finalized', {
        results
      });
    } catch (error) {
      let message = 'An unexpected error occurred';
      let errorCode = 'UNKNOWN_ERROR';

      if (error instanceof InvalidPollTransitionError) {
        message = error.message;
        errorCode = 'INVALID_TRANSITION';
      } else if (error instanceof HostAuthorizationError) {
        message = error.message;
        errorCode = 'INVALID_HOST_KEY';
      } else if (error instanceof Error && error.message === 'Host session not found') {
        message = error.message;
        errorCode = 'HOST_NOT_AUTHENTICATED';
      } else if (error instanceof Error) {
        message = error.message;
      }

      respondError(socket, 'host_close_poll', message, errorCode, callback);
    }
  });
}
