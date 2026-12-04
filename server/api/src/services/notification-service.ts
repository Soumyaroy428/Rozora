import { randomUUID } from 'node:crypto';
import { type Redis } from 'ioredis';

export type NotificationChannel = 'PUSH' | 'WHATSAPP' | 'SOCKET';

export interface UserNotification {
  id: string;
  userId: string;
  channel: NotificationChannel;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export class NotificationService {
  constructor(private readonly redis: Redis) {}

  async enqueue(input: {
    userId: string;
    channel: NotificationChannel;
    title: string;
    body: string;
  }): Promise<UserNotification> {
    const notification: UserNotification = {
      id: randomUUID(),
      userId: input.userId,
      channel: input.channel,
      title: input.title,
      body: input.body,
      read: false,
      createdAt: new Date().toISOString(),
    };

    const key = `notifications:user:${input.userId}`;
    await this.redis.lpush(key, JSON.stringify(notification));
    await this.redis.ltrim(key, 0, 49);
    await this.redis.lpush(
      'queue:notifications',
      JSON.stringify({ ...notification, attempts: 0, maxAttempts: 3 }),
    );

    return notification;
  }

  async listForUser(userId: string): Promise<UserNotification[]> {
    const raw = await this.redis.lrange(`notifications:user:${userId}`, 0, 49);
    return raw.map((item) => JSON.parse(item) as UserNotification);
  }
}
