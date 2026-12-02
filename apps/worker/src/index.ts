import { Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';

import { loadConfig } from './config';
import { NOOP_QUEUE, type NoopJobData, type NoopJobResult, processNoopJob } from './noop.processor';

async function main(): Promise<void> {
  const config = loadConfig();

  // BullMQ requires maxRetriesPerRequest: null on blocking connections.
  const connection = new IORedis(config.redisUrl, { maxRetriesPerRequest: null });
  connection.on('error', (error) => console.error(`[redis] ${error.message}`));

  const worker = new Worker<NoopJobData, NoopJobResult>(NOOP_QUEUE, processNoopJob, {
    connection,
    concurrency: config.concurrency,
  });
  worker.on('failed', (job, error) => console.error(`[noop] job ${job?.id ?? 'unknown'} failed: ${error.message}`));
  worker.on('error', (error) => console.error(`[noop] worker error: ${error.message}`));

  const queue = new Queue<NoopJobData, NoopJobResult>(NOOP_QUEUE, { connection });
  if (config.enqueueSampleJob) {
    await queue.add(
      'sample',
      { message: 'hello from the worker skeleton', enqueuedAt: new Date().toISOString() },
      { removeOnComplete: 100, removeOnFail: 100 },
    );
    console.log('[worker] enqueued one sample job');
  }

  console.log(`[worker] listening on queue "${NOOP_QUEUE}" (concurrency ${config.concurrency})`);

  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[worker] ${signal} received, shutting down gracefully...`);
    try {
      await worker.close(); // waits for in-flight jobs
      await queue.close();
      await connection.quit();
      console.log('[worker] shutdown complete');
      process.exit(0);
    } catch (error) {
      console.error('[worker] error during shutdown', error instanceof Error ? error.message : error);
      process.exit(1);
    }
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((error: unknown) => {
  console.error('[worker] fatal error', error instanceof Error ? error.message : error);
  process.exit(1);
});
