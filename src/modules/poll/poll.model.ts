import mongoose, { Document, Schema } from 'mongoose';

export enum PollType {
  SINGLE_CHOICE = 'SINGLE_CHOICE',
  MULTI_CHOICE = 'MULTI_CHOICE',
  RATING = 'RATING',
  TEXT = 'TEXT'
}

export enum PollStatus {
  CREATED = 'CREATED',
  LIVE = 'LIVE',
  CLOSED = 'CLOSED'
}

export interface IPollOption {
  id: string;
  text: string;
}

export interface IVoteCount {
  optionId: string;
  count: number;
}

export interface ITextResponse {
  text: string;
  timestamp: Date;
}

export interface IPoll {
  title: string;
  description?: string;
  type: PollType;
  options: IPollOption[];
  hostKey: string;
  status: PollStatus;
  code: string;
  voteCounts: IVoteCount[];
  textResponses: ITextResponse[];
  ratingSum: number;
  ratingCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface IPollDocument extends IPoll, Document {}

const PollOptionSchema = new Schema<IPollOption>(
  {
    id: { type: String, required: true },
    text: { type: String, required: true }
  },
  { _id: false }
);

const VoteCountSchema = new Schema<IVoteCount>(
  {
    optionId: { type: String, required: true },
    count: { type: Number, default: 0 }
  },
  { _id: false }
);

const TextResponseSchema = new Schema<ITextResponse>(
  {
    text: { type: String, required: true, maxlength: 500 },
    timestamp: { type: Date, default: Date.now }
  },
  { _id: false }
);

const PollSchema = new Schema<IPollDocument>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 200
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000
    },
    type: {
      type: String,
      enum: Object.values(PollType),
      required: true
    },
    options: {
      type: [PollOptionSchema],
      default: []
    },
    hostKey: {
      type: String,
      required: true
    },
    status: {
      type: String,
      enum: Object.values(PollStatus),
      default: PollStatus.CREATED
    },
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true
    },
    voteCounts: {
      type: [VoteCountSchema],
      default: []
    },
    textResponses: {
      type: [TextResponseSchema],
      default: [],
      validate: {
        validator: function (responses: ITextResponse[]) {
          return responses.length <= 100; // Cap at 100 text responses
        },
        message: 'Text responses limit exceeded (max 100)'
      }
    },
    ratingSum: {
      type: Number,
      default: 0
    },
    ratingCount: {
      type: Number,
      default: 0
    }
  },
  {
    timestamps: true
  }
);

// Index for efficient code lookups
PollSchema.index({ code: 1 });

export const Poll = mongoose.model<IPollDocument>('Poll', PollSchema);
