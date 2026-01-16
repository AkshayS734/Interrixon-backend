import { FastifyInstance } from 'fastify';
import { pollController } from './poll.controller';
import { createPollSchema, getPollByCodeSchema, updatePollStatusSchema } from './poll.schema';

export async function pollRoutes(fastify: FastifyInstance) {
  // POST /polls - Create a new poll
  fastify.post(
    '/polls',
    { schema: createPollSchema },
    pollController.createPoll.bind(pollController)
  );

  // GET /polls/:code - Get poll by join code
  fastify.get(
    '/polls/:code',
    { schema: getPollByCodeSchema },
    pollController.getPollByCode.bind(pollController)
  );

  // PATCH /polls/:code/status - Update poll status
  fastify.patch(
    '/polls/:code/status',
    { schema: updatePollStatusSchema },
    pollController.updatePollStatus.bind(pollController)
  );
}
