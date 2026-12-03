import type { Job } from 'bullmq';

import type { NoopJobData, NoopJobResult } from './noop.processor';
import { processNoopJob } from './noop.processor';

describe('processNoopJob', () => {
  it('echoes the job message and reports a processing timestamp', async () => {
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    const job = {
      id: '1',
      attemptsMade: 0,
      data: { message: 'ping', enqueuedAt: new Date().toISOString() },
    } as unknown as Job<NoopJobData, NoopJobResult>;

    const result = await processNoopJob(job);

    expect(result.echoed).toBe('ping');
    expect(Number.isNaN(Date.parse(result.processedAt))).toBe(false);
    logSpy.mockRestore();
  });
});
