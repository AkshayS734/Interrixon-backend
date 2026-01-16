import { FastifyRequest, FastifyReply } from 'fastify';
import {
  pollService,
  PollNotFoundError,
  InvalidPollDataError,
  InvalidPollTransitionError,
  PollImmutableError,
  HostAuthorizationError
} from './poll.service';
import { 
  CreatePollRequest, 
  GetPollByCodeParams, 
  PollResponse,
  UpdatePollStatusParams,
  UpdatePollStatusBody
} from './poll.schema';
import { IPollDocument, PollType, PollStatus } from './poll.model';

export class PollController {
  /**
   * Transform Mongoose document to API response
   */
  private toPollResponse(poll: IPollDocument, options: { includeHostKey?: boolean } = {}): PollResponse {
    const base: PollResponse = {
      id: poll._id.toString(),
      title: poll.title,
      description: poll.description,
      type: poll.type,
      options: poll.options,
      status: poll.status,
      code: poll.code,
      createdAt: poll.createdAt.toISOString(),
      updatedAt: poll.updatedAt.toISOString()
    };

    if (options.includeHostKey) {
      return { ...base, hostKey: poll.hostKey };
    }

    return base;
  }

  /**
   * Handle domain errors and send appropriate HTTP responses
   */
  private handleError(error: unknown, reply: FastifyReply): void {
    if (error instanceof PollNotFoundError) {
      reply.status(404).send({
        statusCode: 404,
        error: 'Not Found',
        message: error.message
      });
    } else if (error instanceof InvalidPollDataError) {
      reply.status(400).send({
        statusCode: 400,
        error: 'Bad Request',
        message: error.message
      });
    } else if (error instanceof InvalidPollTransitionError) {
      reply.status(400).send({
        statusCode: 400,
        error: 'Bad Request',
        message: error.message
      });
    } else if (error instanceof PollImmutableError) {
      reply.status(400).send({
        statusCode: 400,
        error: 'Bad Request',
        message: error.message
      });
    } else if (error instanceof HostAuthorizationError) {
      reply.status(401).send({
        statusCode: 401,
        error: 'Unauthorized',
        message: error.message
      });
    } else if (error instanceof Error) {
      // Mongoose validation errors
      if (error.name === 'ValidationError') {
        reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: error.message
        });
      } else {
        // Unknown error
        reply.status(500).send({
          statusCode: 500,
          error: 'Internal Server Error',
          message: 'An unexpected error occurred'
        });
      }
    } else {
      reply.status(500).send({
        statusCode: 500,
        error: 'Internal Server Error',
        message: 'An unexpected error occurred'
      });
    }
  }

  /**
   * POST /polls - Create a new poll
   */
  async createPoll(
    request: FastifyRequest<{ Body: CreatePollRequest }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const { title, description, type, options } = request.body;

      const poll = await pollService.createPoll({
        title,
        description,
        type: type as PollType,
        options
      });

      reply.status(201).send(this.toPollResponse(poll, { includeHostKey: true }));
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  /**
   * GET /polls/:code - Get poll by join code
   */
  async getPollByCode(
    request: FastifyRequest<{ Params: GetPollByCodeParams }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const { code } = request.params;
      const poll = await pollService.getPollByCode(code);
      reply.status(200).send(this.toPollResponse(poll));
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  /**
   * PATCH /polls/:code/status - Update poll status (transition to LIVE or CLOSED)
   */
  async updatePollStatus(
    request: FastifyRequest<{ Params: UpdatePollStatusParams; Body: UpdatePollStatusBody }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const { code } = request.params;
      const { status, hostKey } = request.body;
      
      const poll = await pollService.transitionPollStatus(code, status as PollStatus, hostKey);
      reply.status(200).send(this.toPollResponse(poll));
    } catch (error) {
      this.handleError(error, reply);
    }
  }
}

export const pollController = new PollController();
