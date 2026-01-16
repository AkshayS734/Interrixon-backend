import { Poll, IPollDocument, PollType, PollStatus, IPollOption } from './poll.model';
import { customAlphabet } from 'nanoid';

// Generate short, uppercase alphanumeric codes (e.g., "A7B2C9")
const nanoid = customAlphabet('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', 6);
// Generate longer host keys to authenticate host-only actions
const hostKeyNanoid = customAlphabet('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', 12);

export class PollNotFoundError extends Error {
  constructor(code: string) {
    super(`Poll with code '${code}' not found`);
    this.name = 'PollNotFoundError';
  }
}

export class InvalidPollTransitionError extends Error {
  constructor(from: PollStatus, to: PollStatus) {
    super(`Invalid status transition from ${from} to ${to}`);
    this.name = 'InvalidPollTransitionError';
  }
}

export class PollImmutableError extends Error {
  constructor() {
    super('Poll structure cannot be modified once LIVE');
    this.name = 'PollImmutableError';
  }
}

export class InvalidPollDataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidPollDataError';
  }
}

export class HostAuthorizationError extends Error {
  constructor() {
    super('Invalid host key');
    this.name = 'HostAuthorizationError';
  }
}

export interface CreatePollData {
  title: string;
  description?: string;
  type: PollType;
  options?: IPollOption[];
  hostKey?: string;
}

export class PollService {
  /**
   * Generate a unique poll join code
   */
  private async generateUniqueCode(): Promise<string> {
    let code: string;
    let attempts = 0;
    const maxAttempts = 10;

    do {
      code = nanoid();
      const existing = await Poll.findOne({ code });
      if (!existing) {
        return code;
      }
      attempts++;
    } while (attempts < maxAttempts);

    throw new Error('Failed to generate unique poll code');
  }

  /**
   * Generate a host key for authenticating host actions
   */
  private generateHostKey(): string {
    return hostKeyNanoid();
  }

  /**
   * Validate poll options based on poll type
   */
  private validatePollOptions(type: PollType, options?: IPollOption[]): void {
    if (type === PollType.SINGLE_CHOICE || type === PollType.MULTI_CHOICE) {
      if (!options || options.length < 2) {
        throw new InvalidPollDataError(
          'Choice-based polls must have at least 2 options'
        );
      }

      // Validate option IDs are unique
      const ids = options.map(opt => opt.id);
      const uniqueIds = new Set(ids);
      if (ids.length !== uniqueIds.size) {
        throw new InvalidPollDataError('Option IDs must be unique');
      }

      // Validate option text is not empty
      const hasEmptyText = options.some(opt => !opt.text || opt.text.trim() === '');
      if (hasEmptyText) {
        throw new InvalidPollDataError('Option text cannot be empty');
      }
    }

    if (type === PollType.RATING || type === PollType.TEXT) {
      // These types don't require options array
      // (Rating is implicit 1-5 or 1-10, TEXT is free-form)
    }
  }

  /**
   * Create a new poll
   */
  async createPoll(data: CreatePollData): Promise<IPollDocument> {
    // Validate options based on type
    this.validatePollOptions(data.type, data.options);

    // Generate unique code
    const code = await this.generateUniqueCode();
    const hostKey = data.hostKey || this.generateHostKey();

    // Pre-initialize voteCounts for choice-based polls to enable atomic $inc updates
    const voteCounts =
      data.type === PollType.SINGLE_CHOICE || data.type === PollType.MULTI_CHOICE
        ? (data.options || []).map(opt => ({ optionId: opt.id, count: 0 }))
        : [];

    // Create poll
    const poll = new Poll({
      title: data.title,
      description: data.description,
      type: data.type,
      options: data.options || [],
      hostKey,
      voteCounts,
      status: PollStatus.CREATED,
      code
    });

    await poll.save();
    return poll;
  }

  /**
   * Get poll by join code
   */
  async getPollByCode(code: string): Promise<IPollDocument> {
    const poll = await Poll.findOne({ code: code.toUpperCase() });
    
    if (!poll) {
      throw new PollNotFoundError(code);
    }

    return poll;
  }

  /**
   * Get poll by ID
   */
  async getPollById(id: string): Promise<IPollDocument> {
    const poll = await Poll.findById(id);
    
    if (!poll) {
      throw new PollNotFoundError(id);
    }

    return poll;
  }

  /**
   * Transition poll status (enforces lifecycle rules)
   */
  async transitionPollStatus(
    code: string,
    newStatus: PollStatus,
    hostKey: string
  ): Promise<IPollDocument> {
    const poll = await this.getPollByCode(code);

    // Enforce host authentication for lifecycle transitions
    if (!hostKey || poll.hostKey !== hostKey) {
      throw new HostAuthorizationError();
    }

    // Validate transition
    const validTransitions: Record<PollStatus, PollStatus[]> = {
      [PollStatus.CREATED]: [PollStatus.LIVE],
      [PollStatus.LIVE]: [PollStatus.CLOSED],
      [PollStatus.CLOSED]: [] // Terminal state
    };

    if (!validTransitions[poll.status].includes(newStatus)) {
      throw new InvalidPollTransitionError(poll.status, newStatus);
    }

    poll.status = newStatus;
    await poll.save();

    return poll;
  }

  /**
   * Validate host access and return poll
   */
  async getPollForHost(code: string, hostKey: string): Promise<IPollDocument> {
    const poll = await this.getPollByCode(code);
    if (!hostKey || poll.hostKey !== hostKey) {
      throw new HostAuthorizationError();
    }
    return poll;
  }

  /**
   * Update poll (only allowed when status is CREATED)
   */
  async updatePoll(
    code: string,
    updates: Partial<CreatePollData>
  ): Promise<IPollDocument> {
    const poll = await this.getPollByCode(code);

    // Cannot modify once LIVE or CLOSED
    if (poll.status !== PollStatus.CREATED) {
      throw new PollImmutableError();
    }

    // Validate updates
    if (updates.type) {
      this.validatePollOptions(updates.type, updates.options || poll.options);
    } else if (updates.options) {
      this.validatePollOptions(poll.type, updates.options);
    }

    // Apply updates
    if (updates.title !== undefined) poll.title = updates.title;
    if (updates.description !== undefined) poll.description = updates.description;
    if (updates.type !== undefined) poll.type = updates.type;
    if (updates.options !== undefined) poll.options = updates.options;

    // Re-initialize voteCounts when poll structure changes while CREATED
    if (
      updates.type !== undefined ||
      updates.options !== undefined
    ) {
      if (poll.type === PollType.SINGLE_CHOICE || poll.type === PollType.MULTI_CHOICE) {
        poll.voteCounts = (poll.options || []).map(opt => ({ optionId: opt.id, count: 0 }));
      } else {
        poll.voteCounts = [];
      }

      // Reset rating aggregates when structure changes
      if (poll.type !== PollType.RATING) {
        poll.ratingSum = 0;
        poll.ratingCount = 0;
      }
      // Clear text responses if switching away from TEXT
      if (poll.type !== PollType.TEXT) {
        poll.textResponses = [];
      }
    }

    await poll.save();
    return poll;
  }

  /**
   * Delete poll (only allowed when status is CREATED)
   */
  async deletePoll(code: string): Promise<void> {
    const poll = await this.getPollByCode(code);

    // Only allow deletion of non-live polls
    if (poll.status !== PollStatus.CREATED) {
      throw new PollImmutableError();
    }

    await Poll.deleteOne({ _id: poll._id });
  }

  /**
   * List all polls (for admin/debugging purposes)
   */
  async listPolls(
    filter: Partial<{ status: PollStatus }> = {},
    limit: number = 50
  ): Promise<IPollDocument[]> {
    return Poll.find(filter).sort({ createdAt: -1 }).limit(limit);
  }
}

export const pollService = new PollService();
