import Fastify from 'fastify';
import cors from '@fastify/cors';
import { pollRoutes } from './modules/poll/poll.routes';

export const app = Fastify({
  logger: true
});

// Register CORS
app.register(cors, {
  origin: process.env.CORS_ORIGIN || '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE']
});

// Register routes
app.register(pollRoutes);