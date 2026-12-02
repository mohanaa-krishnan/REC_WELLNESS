import type { Job } from 'bullmq';

export const NOOP_QUEUE = 'noop';

export interface NoopJobData {
  message: string;
  enqueuedAt: string;
}

export interface NoopJobResult {
  echoed: string;
  processedAt: string;
}

/**
 * Sample processor: logs and echoes the payload. It is a placeholder that proves the queue wiring;
 * transcription and AI processors are added in later phases.
 */
export async function processNoopJob(job: Job<NoopJobData, NoopJobResult>): Promise<NoopJobResult> {
  console.log(`[noop] processing job ${job.id ?? 'unknown'} (attempt ${job.attemptsMade + 1})`);
  const result: NoopJobResult = { echoed: job.data.message, processedAt: new Date().toISOString() };
  console.log(`[noop] job ${job.id ?? 'unknown'} done`);
  return result;
}
