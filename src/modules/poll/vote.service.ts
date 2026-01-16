import { Poll, IPollDocument, PollType, PollStatus } from './poll.model';

// Domain errors
export class PollNotLiveError extends Error {
  constructor(status: PollStatus) {
    super(`Poll is not live (current status: ${status})`);
    this.name = 'PollNotLiveError';
  }
}

export class DuplicateVoteError extends Error {
  constructor() {
    super('You have already voted in this poll');
    this.name = 'DuplicateVoteError';
  }
}

export class InvalidVoteError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidVoteError';
  }
}

// Vote payload types
export type SingleChoiceVote = {
  type: 'SINGLE_CHOICE';
  optionId: string;
};

export type MultiChoiceVote = {
  type: 'MULTI_CHOICE';
  optionIds: string[];
};

export type RatingVote = {
  type: 'RATING';
  rating: number;
};

export type TextVote = {
  type: 'TEXT';
  text: string;
};

export type VotePayload = SingleChoiceVote | MultiChoiceVote | RatingVote | TextVote;

export interface VoteResult {
  success: boolean;
  poll: IPollDocument;
}

export class VoteService {
  /**
   * Validate that poll is live
   */
  private validatePollIsLive(poll: IPollDocument): void {
    if (poll.status !== PollStatus.LIVE) {
      throw new PollNotLiveError(poll.status);
    }
  }

  /**
   * Validate single choice vote
   */
  private validateSingleChoiceVote(poll: IPollDocument, vote: SingleChoiceVote): void {
    if (!vote.optionId) {
      throw new InvalidVoteError('Option ID is required for single choice vote');
    }

    const optionExists = poll.options.some(opt => opt.id === vote.optionId);
    if (!optionExists) {
      throw new InvalidVoteError(`Invalid option ID: ${vote.optionId}`);
    }
  }

  /**
   * Validate multi choice vote
   */
  private validateMultiChoiceVote(poll: IPollDocument, vote: MultiChoiceVote): void {
    if (!Array.isArray(vote.optionIds) || vote.optionIds.length === 0) {
      throw new InvalidVoteError('At least one option must be selected for multi choice vote');
    }

    // Check all option IDs are valid
    const validOptionIds = new Set(poll.options.map(opt => opt.id));
    const invalidOptions = vote.optionIds.filter(id => !validOptionIds.has(id));
    
    if (invalidOptions.length > 0) {
      throw new InvalidVoteError(`Invalid option IDs: ${invalidOptions.join(', ')}`);
    }

    // Check for duplicates
    const uniqueIds = new Set(vote.optionIds);
    if (uniqueIds.size !== vote.optionIds.length) {
      throw new InvalidVoteError('Duplicate option IDs are not allowed');
    }
  }

  /**
   * Validate rating vote
   */
  private validateRatingVote(_poll: IPollDocument, vote: RatingVote): void {
    if (typeof vote.rating !== 'number') {
      throw new InvalidVoteError('Rating must be a number');
    }

    if (!Number.isInteger(vote.rating)) {
      throw new InvalidVoteError('Rating must be an integer');
    }

    // Support 1-5 or 1-10 rating scale
    if (vote.rating < 1 || vote.rating > 10) {
      throw new InvalidVoteError('Rating must be between 1 and 10');
    }
  }

  /**
   * Validate text vote
   */
  private validateTextVote(poll: IPollDocument, vote: TextVote): void {
    if (!vote.text || typeof vote.text !== 'string') {
      throw new InvalidVoteError('Text is required for text vote');
    }

    const trimmedText = vote.text.trim();
    if (trimmedText.length === 0) {
      throw new InvalidVoteError('Text cannot be empty');
    }

    if (trimmedText.length > 500) {
      throw new InvalidVoteError('Text exceeds maximum length of 500 characters');
    }

    // Check if text responses limit reached
    if (poll.textResponses.length >= 100) {
      throw new InvalidVoteError('Maximum number of text responses reached');
    }
  }

  /**
   * Validate vote payload based on poll type
   */
  private validateVote(poll: IPollDocument, vote: VotePayload): void {
    // Ensure vote type matches poll type
    if (vote.type !== poll.type) {
      throw new InvalidVoteError(
        `Vote type mismatch: expected ${poll.type}, got ${vote.type}`
      );
    }

    switch (poll.type) {
      case PollType.SINGLE_CHOICE:
        this.validateSingleChoiceVote(poll, vote as SingleChoiceVote);
        break;
      case PollType.MULTI_CHOICE:
        this.validateMultiChoiceVote(poll, vote as MultiChoiceVote);
        break;
      case PollType.RATING:
        this.validateRatingVote(poll, vote as RatingVote);
        break;
      case PollType.TEXT:
        this.validateTextVote(poll, vote as TextVote);
        break;
    }
  }

  /**
   * Submit vote and update aggregation atomically
   */
  async submitVote(
    pollCode: string,
    vote: VotePayload,
    hasVoted: boolean
  ): Promise<VoteResult> {
    // Check for duplicate vote
    if (hasVoted) {
      throw new DuplicateVoteError();
    }

    // Find poll
    const poll = await Poll.findOne({ code: pollCode.toUpperCase() });
    if (!poll) {
      throw new Error(`Poll with code '${pollCode}' not found`);
    }

    // Validate poll is live
    this.validatePollIsLive(poll);

    // Validate vote
    this.validateVote(poll, vote);

    // Update aggregation based on vote type
    await this.updateAggregation(poll, vote);

    // Reload to get updated data
    const updatedPoll = await Poll.findById(poll._id);
    if (!updatedPoll) {
      throw new Error('Failed to reload poll after vote');
    }

    return {
      success: true,
      poll: updatedPoll
    };
  }

  /**
   * Update aggregation atomically
   */
  private async updateAggregation(poll: IPollDocument, vote: VotePayload): Promise<void> {
    switch (vote.type) {
      case 'SINGLE_CHOICE':
        await this.updateSingleChoiceAggregation(poll, vote);
        break;
      case 'MULTI_CHOICE':
        await this.updateMultiChoiceAggregation(poll, vote);
        break;
      case 'RATING':
        await this.updateRatingAggregation(poll, vote);
        break;
      case 'TEXT':
        await this.updateTextAggregation(poll, vote);
        break;
    }
  }

  /**
   * Update single choice aggregation
   */
  private async updateSingleChoiceAggregation(
    poll: IPollDocument,
    vote: SingleChoiceVote
  ): Promise<void> {
    await Poll.updateOne(
      { _id: poll._id },
      {
        $inc: {
          'voteCounts.$[opt].count': 1
        }
      },
      {
        arrayFilters: [{ 'opt.optionId': vote.optionId }]
      }
    );
  }

  /**
   * Update multi choice aggregation
   */
  private async updateMultiChoiceAggregation(
    poll: IPollDocument,
    vote: MultiChoiceVote
  ): Promise<void> {
    const inc: Record<string, number> = {};
    const arrayFilters: Record<string, string>[] = [];

    vote.optionIds.forEach((optionId, idx) => {
      inc[`voteCounts.$[opt${idx}].count`] = 1;
      arrayFilters.push({ [`opt${idx}.optionId`]: optionId });
    });

    await Poll.updateOne(
      { _id: poll._id },
      { $inc: inc },
      { arrayFilters }
    );
  }

  /**
   * Update rating aggregation
   */
  private async updateRatingAggregation(
    poll: IPollDocument,
    vote: RatingVote
  ): Promise<void> {
    await Poll.updateOne(
      { _id: poll._id },
      {
        $inc: {
          ratingSum: vote.rating,
          ratingCount: 1
        }
      }
    );
  }

  /**
   * Update text aggregation
   */
  private async updateTextAggregation(
    poll: IPollDocument,
    vote: TextVote
  ): Promise<void> {
    await Poll.updateOne(
      { _id: poll._id },
      {
        $push: {
          textResponses: {
            $each: [{ text: vote.text.trim(), timestamp: new Date() }],
            $slice: -100 // Keep only last 100 responses
          }
        }
      }
    );
  }
}

export const voteService = new VoteService();
