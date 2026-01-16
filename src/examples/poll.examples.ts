/**
 * Poll Module Examples
 * 
 * This file demonstrates how to use the Poll service directly
 * Useful for testing or understanding the API
 */

import { pollService, PollType, PollStatus } from '../modules/poll';

async function exampleUsage() {
  try {
    // Example 1: Create a single choice poll
    console.log('\nCreating a single choice poll...');
    const singleChoicePoll = await pollService.createPoll({
      title: 'What is your favorite programming language?',
      description: 'Vote for your top choice',
      type: PollType.SINGLE_CHOICE,
      options: [
        { id: '1', text: 'JavaScript' },
        { id: '2', text: 'TypeScript' },
        { id: '3', text: 'Python' },
        { id: '4', text: 'Go' }
      ]
    });
    console.log('Poll created:', {
      code: singleChoicePoll.code,
      title: singleChoicePoll.title,
      status: singleChoicePoll.status,
      hostKey: singleChoicePoll.hostKey
    });

    // Example 2: Get poll by code
    console.log(`\nFetching poll by code: ${singleChoicePoll.code}`);
    const fetchedPoll = await pollService.getPollByCode(singleChoicePoll.code);
    console.log('Poll found:', {
      id: fetchedPoll._id.toString(),
      title: fetchedPoll.title,
      optionsCount: fetchedPoll.options.length
    });

    // Example 3: Create a multi-choice poll
    console.log('\nCreating a multi-choice poll...');
    const multiChoicePoll = await pollService.createPoll({
      title: 'Which frontend frameworks do you use?',
      description: 'Select all that apply',
      type: PollType.MULTI_CHOICE,
      options: [
        { id: '1', text: 'React' },
        { id: '2', text: 'Vue' },
        { id: '3', text: 'Angular' },
        { id: '4', text: 'Svelte' }
      ]
    });
    console.log('Multi-choice poll created:', multiChoicePoll.code);

    // Example 4: Create a rating poll
    console.log('\nCreating a rating poll...');
    const ratingPoll = await pollService.createPoll({
      title: 'How satisfied are you with our service?',
      type: PollType.RATING,
      options: [] // Rating polls don't need explicit options
    });
    console.log('Rating poll created:', ratingPoll.code);

    // Example 5: Create a text poll
    console.log('\nCreating a text poll...');
    const textPoll = await pollService.createPoll({
      title: 'What feature would you like to see next?',
      type: PollType.TEXT,
      options: [] // Text polls don't need options
    });
    console.log('Text poll created:', textPoll.code);

    // Example 6: Transition poll status
    console.log(`\nTransitioning poll ${singleChoicePoll.code} to LIVE...`);
    const livePoll = await pollService.transitionPollStatus(
      singleChoicePoll.code,
      PollStatus.LIVE,
      singleChoicePoll.hostKey
    );
    console.log('Poll is now LIVE:', livePoll.status);

    // Example 7: Try to modify a LIVE poll (should fail)
    console.log('\nAttempting to modify LIVE poll (should fail)...');
    try {
      await pollService.updatePoll(singleChoicePoll.code, {
        title: 'Updated title'
      });
    } catch (error) {
      if (error instanceof Error) {
        console.log('Expected error:', error.message);
      }
    }

    // Example 8: List all polls
    console.log('\nListing all polls...');
    const allPolls = await pollService.listPolls();
    console.log(`Found ${allPolls.length} polls`);
    allPolls.forEach(poll => {
      console.log(`   - ${poll.code}: ${poll.title} (${poll.status})`);
    });

    console.log('\nAll examples completed successfully!\n');

  } catch (error) {
    console.error('Error:', error);
  }
}

// Export for use in other files
export { exampleUsage };

// Run if this file is executed directly
if (require.main === module) {
  // Need to connect to DB first
  console.log('Run this with: npm run dev');
  console.log('Or import and call exampleUsage() after DB connection');
}
