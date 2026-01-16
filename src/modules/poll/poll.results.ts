import { IPollDocument, PollType } from './poll.model';

export interface PollMetadata {
  id: string;
  code: string;
  title: string;
  description?: string;
  type: PollType;
  status: string;
  options: Array<{ id: string; text: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface SingleChoiceResults {
  type: 'SINGLE_CHOICE';
  totalVotes: number;
  options: Array<{
    id: string;
    text: string;
    count: number;
    percentage: number;
  }>;
}

export interface MultiChoiceResults {
  type: 'MULTI_CHOICE';
  totalVotes: number;
  options: Array<{
    id: string;
    text: string;
    count: number;
    percentage: number;
  }>;
}

export interface RatingResults {
  type: 'RATING';
  totalVotes: number;
  average: number;
  sum: number;
  count: number;
}

export interface TextResults {
  type: 'TEXT';
  totalVotes: number;
  responses: Array<{
    text: string;
    timestamp: string;
  }>;
}

export type PollResults = 
  | SingleChoiceResults 
  | MultiChoiceResults 
  | RatingResults 
  | TextResults;

export class PollResultsHelper {
  /**
   * Transform poll document to metadata
   */
  toPollMetadata(poll: IPollDocument): PollMetadata {
    return {
      id: poll._id.toString(),
      code: poll.code,
      title: poll.title,
      description: poll.description,
      type: poll.type,
      status: poll.status,
      options: poll.options.map(opt => ({
        id: opt.id,
        text: opt.text
      })),
      createdAt: poll.createdAt.toISOString(),
      updatedAt: poll.updatedAt.toISOString()
    };
  }

  /**
   * Transform poll document to aggregated results
   */
  toPollResults(poll: IPollDocument): PollResults {
    switch (poll.type) {
      case PollType.SINGLE_CHOICE:
        return this.getSingleChoiceResults(poll);
      case PollType.MULTI_CHOICE:
        return this.getMultiChoiceResults(poll);
      case PollType.RATING:
        return this.getRatingResults(poll);
      case PollType.TEXT:
        return this.getTextResults(poll);
      default:
        throw new Error(`Unknown poll type: ${poll.type}`);
    }
  }

  /**
   * Get single choice results
   */
  private getSingleChoiceResults(poll: IPollDocument): SingleChoiceResults {
    const totalVotes = this.computeChoiceTotal(poll);

    const options = poll.options.map(opt => {
      const voteCount = poll.voteCounts.find(vc => vc.optionId === opt.id);
      const count = voteCount ? voteCount.count : 0;
      const percentage = totalVotes > 0 
        ? Math.round((count / totalVotes) * 100 * 100) / 100 
        : 0;

      return {
        id: opt.id,
        text: opt.text,
        count,
        percentage
      };
    });

    return {
      type: 'SINGLE_CHOICE',
      totalVotes,
      options
    };
  }

  /**
   * Get multi choice results
   */
  private getMultiChoiceResults(poll: IPollDocument): MultiChoiceResults {
    const totalVotes = this.computeChoiceTotal(poll);

    const options = poll.options.map(opt => {
      const voteCount = poll.voteCounts.find(vc => vc.optionId === opt.id);
      const count = voteCount ? voteCount.count : 0;
      const percentage = totalVotes > 0 
        ? Math.round((count / totalVotes) * 100 * 100) / 100 
        : 0;

      return {
        id: opt.id,
        text: opt.text,
        count,
        percentage
      };
    });

    return {
      type: 'MULTI_CHOICE',
      totalVotes,
      options
    };
  }

  /**
   * Get rating results
   */
  private getRatingResults(poll: IPollDocument): RatingResults {
    const average = poll.ratingCount > 0 
      ? Math.round((poll.ratingSum / poll.ratingCount) * 100) / 100 
      : 0;

    return {
      type: 'RATING',
      totalVotes: poll.ratingCount,
      average,
      sum: poll.ratingSum,
      count: poll.ratingCount
    };
  }

  /**
   * Get text results
   */
  private getTextResults(poll: IPollDocument): TextResults {
    return {
      type: 'TEXT',
      totalVotes: poll.textResponses.length,
      responses: poll.textResponses.map(response => ({
        text: response.text,
        timestamp: response.timestamp.toISOString()
      }))
    };
  }

  /**
   * Compute total votes for choice-based polls by summing option counts
   */
  private computeChoiceTotal(poll: IPollDocument): number {
    return poll.voteCounts.reduce((sum, vc) => sum + (vc.count || 0), 0);
  }
}

export const pollResultsHelper = new PollResultsHelper();
