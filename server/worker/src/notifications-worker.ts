export type NotificationChannel = 'PUSH' | 'WHATSAPP' | 'SOCKET';

export interface NotificationJob {
  id: string;
  userId: string;
  channel: NotificationChannel;
  title: string;
  body: string;
  attempts: number;
  maxAttempts: number;
}

export interface NotificationTransport {
  send(job: NotificationJob): Promise<void>;
}

export interface DispatchResult {
  jobId: string;
  status: 'DELIVERED' | 'RETRY_SCHEDULED' | 'DEAD_LETTER';
  attempts: number;
  nextDelayMs?: number;
}

export class NotificationDispatcher {
  constructor(private readonly transports: Record<NotificationChannel, NotificationTransport>) {}

  async dispatch(job: NotificationJob): Promise<DispatchResult> {
    const attempt = job.attempts + 1;
    try {
      await this.transports[job.channel].send({ ...job, attempts: attempt });
      return { jobId: job.id, status: 'DELIVERED', attempts: attempt };
    } catch {
      if (attempt >= job.maxAttempts) {
        return { jobId: job.id, status: 'DEAD_LETTER', attempts: attempt };
      }
      const nextDelayMs = Math.pow(2, attempt) * 1000;
      return { jobId: job.id, status: 'RETRY_SCHEDULED', attempts: attempt, nextDelayMs };
    }
  }
}
