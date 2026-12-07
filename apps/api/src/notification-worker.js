import 'dotenv/config';
import Redis from 'ioredis';
import { Worker } from 'bullmq';

const connection = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: null
});

const worker = new Worker('notifications', async (job) => {
  if (job.name === 'sandbox-notification') {
    const mode = process.env.NOTIFICATION_MODE || 'console';
    if (mode !== 'console') {
      throw new Error('Unsupported notification mode; only console sandbox processing is enabled');
    }

    // Never log message bodies, recipient addresses, phone numbers, or other patient data.
    process.stdout.write(JSON.stringify({
      event: 'notification_sandbox_processed',
      jobId: String(job.id),
      channel: job.data?.channel || 'unknown',
      mode
    }) + '\n');

    return { sandboxProcessed: true, deliveryAttempted: false };
  }

  if (job.name === 'waitlist-followup') {
    process.stdout.write(JSON.stringify({
      event: 'waitlist_followup_sandbox_processed',
      jobId: String(job.id),
      mode: 'console'
    }) + '\n');

    return { sandboxProcessed: true, deliveryAttempted: false };
  }

  throw new Error('Unsupported notification job type');
}, {
  connection,
  concurrency: 5
});

worker.on('completed', (job) => {
  process.stdout.write(JSON.stringify({
    event: 'notification_job_completed',
    jobId: String(job.id)
  }) + '\n');
});

worker.on('failed', (job, error) => {
  // Log only the error class; exception messages can accidentally contain sensitive data.
  process.stderr.write(JSON.stringify({
    event: 'notification_job_failed',
    jobId: job ? String(job.id) : null,
    errorType: error?.name || 'Error'
  }) + '\n');
});

let closing = false;
async function shutdown() {
  if (closing) return;
  closing = true;
  await worker.close();
  await connection.quit();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

process.stdout.write(JSON.stringify({ event: 'notification_worker_ready', mode: process.env.NOTIFICATION_MODE || 'console' }) + '\n');
