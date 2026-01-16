import { Namespace, Socket } from 'socket.io';
import { pollService } from '../modules/poll/poll.service';
import {
  voteService,
  VotePayload,
  PollNotLiveError,
  DuplicateVoteError,
  InvalidVoteError
} from '../modules/poll/vote.service';
import { pollResultsHelper } from '../modules/poll/poll.results';
import { SocketData } from './socket';

interface JoinPollPayload {
  code: string;
}

interface SubmitVotePayload {
  vote: VotePayload;
}

export function pollSocketHandler(namespace: Namespace, socket: Socket) {
  /**
   * Handle join_poll event
   */
  socket.on('join_poll', async (payload: JoinPollPayload, callback) => {
    try {
      const { code } = payload;

      if (!code || typeof code !== 'string') {
        return callback({
          success: false,
          error: 'Poll code is required'
        });
      }

      // Fetch poll
      const poll = await pollService.getPollByCode(code);

      // Leave previous room if any
      if (socket.data.pollCode) {
        socket.leave(socket.data.pollCode);
      }

      // Join new room
      const roomName = poll.code;
      await socket.join(roomName);

      // Update socket data
      socket.data.pollCode = poll.code;
      socket.data.hasVoted = false; // Reset vote status when joining

      // Prepare response data
      const metadata = pollResultsHelper.toPollMetadata(poll);
      const results = pollResultsHelper.toPollResults(poll);

      // Send acknowledgment with poll data
      callback({
        success: true,
        data: {
          poll: metadata,
          results
        }
      });

      // Emit poll_joined event to the socket
      socket.emit('poll_joined', {
        poll: metadata,
        results
      });

    } catch (error) {
      let errorMessage = 'An unexpected error occurred';
      if (error instanceof Error) {
        errorMessage = error.message;
      }

      callback({
        success: false,
        error: errorMessage
      });

      socket.emit('error', {
        event: 'join_poll',
        message: errorMessage
      });
    }
  });

  /**
   * Handle submit_vote event
   */
  socket.on('submit_vote', async (payload: SubmitVotePayload, callback) => {
    try {
      const socketData = socket.data as SocketData;

      // Ensure socket is in a poll room
      if (!socketData.pollCode) {
        return callback({
          success: false,
          error: 'You must join a poll before voting'
        });
      }

      if (!payload.vote) {
        return callback({
          success: false,
          error: 'Vote data is required'
        });
      }

      // Submit vote
      const result = await voteService.submitVote(
        socketData.pollCode,
        payload.vote,
        socketData.hasVoted
      );

      // Mark as voted
      socketData.hasVoted = true;

      // Get updated results
      const results = pollResultsHelper.toPollResults(result.poll);

      // Send acknowledgment
      callback({
        success: true,
        data: {
          message: 'Vote submitted successfully'
        }
      });

      // Emit vote accepted to the voter
      socket.emit('vote_accepted', {
        message: 'Your vote has been recorded'
      });

      // Broadcast updated results to all clients in the room
      namespace.to(socketData.pollCode).emit('results_updated', {
        results
      });

    } catch (error) {
      let errorMessage = 'An unexpected error occurred';
      let errorCode = 'UNKNOWN_ERROR';

      if (error instanceof PollNotLiveError) {
        errorMessage = error.message;
        errorCode = 'POLL_NOT_LIVE';
      } else if (error instanceof DuplicateVoteError) {
        errorMessage = error.message;
        errorCode = 'DUPLICATE_VOTE';
      } else if (error instanceof InvalidVoteError) {
        errorMessage = error.message;
        errorCode = 'INVALID_VOTE';
      } else if (error instanceof Error) {
        errorMessage = error.message;
      }

      callback({
        success: false,
        error: errorMessage,
        code: errorCode
      });

      socket.emit('error', {
        event: 'submit_vote',
        message: errorMessage,
        code: errorCode
      });
    }
  });

  /**
   * Handle get_results event (for refreshing results)
   */
  socket.on('get_results', async (callback) => {
    try {
      const socketData = socket.data as SocketData;

      if (!socketData.pollCode) {
        return callback({
          success: false,
          error: 'You must join a poll first'
        });
      }

      // Fetch current poll
      const poll = await pollService.getPollByCode(socketData.pollCode);

      // Get results
      const results = pollResultsHelper.toPollResults(poll);

      callback({
        success: true,
        data: { results }
      });

    } catch (error) {
      console.error('Error in get_results:', error);
      
      let errorMessage = 'An unexpected error occurred';
      if (error instanceof Error) {
        errorMessage = error.message;
      }

      callback({
        success: false,
        error: errorMessage
      });
    }
  });
}
