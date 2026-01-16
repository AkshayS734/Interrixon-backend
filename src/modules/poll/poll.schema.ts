import { FastifySchema } from 'fastify';

// JSON Schema for poll option
const pollOptionSchema = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    text: { type: 'string', minLength: 1, maxLength: 200 }
  },
  required: ['id', 'text']
};

// JSON Schema for poll response
const pollResponseSchema = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    title: { type: 'string' },
    description: { type: 'string' },
    type: {
      type: 'string',
      enum: ['SINGLE_CHOICE', 'MULTI_CHOICE', 'RATING', 'TEXT']
    },
    options: {
      type: 'array',
      items: pollOptionSchema
    },
    status: {
      type: 'string',
      enum: ['CREATED', 'LIVE', 'CLOSED']
    },
    code: { type: 'string' },
    hostKey: { type: 'string' },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' }
  },
  required: ['id', 'title', 'type', 'options', 'status', 'code', 'createdAt', 'updatedAt']
};

// Schema for POST /polls
export const createPollSchema: FastifySchema = {
  body: {
    type: 'object',
    properties: {
      title: {
        type: 'string',
        minLength: 1,
        maxLength: 200
      },
      description: {
        type: 'string',
        maxLength: 1000
      },
      type: {
        type: 'string',
        enum: ['SINGLE_CHOICE', 'MULTI_CHOICE', 'RATING', 'TEXT']
      },
      options: {
        type: 'array',
        items: pollOptionSchema,
        minItems: 0
      }
    },
    required: ['title', 'type']
  },
  response: {
    201: pollResponseSchema,
    400: {
      type: 'object',
      properties: {
        statusCode: { type: 'number' },
        error: { type: 'string' },
        message: { type: 'string' }
      }
    }
  }
};

// Schema for GET /polls/:code
export const getPollByCodeSchema: FastifySchema = {
  params: {
    type: 'object',
    properties: {
      code: {
        type: 'string',
        minLength: 4,
        maxLength: 10
      }
    },
    required: ['code']
  },
  response: {
    200: pollResponseSchema,
    404: {
      type: 'object',
      properties: {
        statusCode: { type: 'number' },
        error: { type: 'string' },
        message: { type: 'string' }
      }
    }
  }
};

// TypeScript types for request/response
export interface CreatePollRequest {
  title: string;
  description?: string;
  type: 'SINGLE_CHOICE' | 'MULTI_CHOICE' | 'RATING' | 'TEXT';
  options?: Array<{ id: string; text: string }>;
}

export interface PollResponse {
  id: string;
  title: string;
  description?: string;
  type: string;
  options: Array<{ id: string; text: string }>;
  status: string;
  code: string;
  hostKey?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GetPollByCodeParams {
  code: string;
}

// Schema for PATCH /polls/:code/status
export const updatePollStatusSchema: FastifySchema = {
  params: {
    type: 'object',
    properties: {
      code: {
        type: 'string',
        minLength: 4,
        maxLength: 10
      }
    },
    required: ['code']
  },
  body: {
    type: 'object',
    properties: {
      status: {
        type: 'string',
        enum: ['LIVE', 'CLOSED']
      },
      hostKey: {
        type: 'string',
        minLength: 8,
        maxLength: 50
      }
    },
    required: ['status', 'hostKey']
  },
  response: {
    200: pollResponseSchema,
    400: {
      type: 'object',
      properties: {
        statusCode: { type: 'number' },
        error: { type: 'string' },
        message: { type: 'string' }
      }
    }
  }
};

export interface UpdatePollStatusParams {
  code: string;
}

export interface UpdatePollStatusBody {
  status: 'LIVE' | 'CLOSED';
  hostKey: string;
}
