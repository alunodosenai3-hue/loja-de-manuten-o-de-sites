import { Ratelimit } from '@upstash/ratelimit';
import { isRedisConfigured } from './env.js';
import { getRedis } from './redis.js';

let loginLimiter: Ratelimit | null = null;
let orderLimiter: Ratelimit | null = null;
let contactLimiter: Ratelimit | null = null;

function getLoginLimiter(): Ratelimit {
  if (!loginLimiter) {
    loginLimiter = new Ratelimit({
      redis: getRedis(),
      limiter: Ratelimit.slidingWindow(5, '1 m'),
      prefix: 'ratelimit:login',
    });
  }
  return loginLimiter;
}

function getOrderLimiter(): Ratelimit {
  if (!orderLimiter) {
    orderLimiter = new Ratelimit({
      redis: getRedis(),
      limiter: Ratelimit.slidingWindow(10, '1 m'),
      prefix: 'ratelimit:orders',
    });
  }
  return orderLimiter;
}

function getContactLimiter(): Ratelimit {
  if (!contactLimiter) {
    contactLimiter = new Ratelimit({
      redis: getRedis(),
      limiter: Ratelimit.slidingWindow(8, '1 m'),
      prefix: 'ratelimit:contact',
    });
  }
  return contactLimiter;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

export async function checkRateLimit(
  bucket: 'login' | 'order' | 'contact',
  identifier: string,
): Promise<RateLimitResult> {
  if (!isRedisConfigured()) {
    return { allowed: true, retryAfterSeconds: 0 };
  }
  const limiter =
    bucket === 'login'
      ? getLoginLimiter()
      : bucket === 'order'
        ? getOrderLimiter()
        : getContactLimiter();
  const result = await limiter.limit(identifier || 'unknown');
  if (result.success) {
    return { allowed: true, retryAfterSeconds: 0 };
  }
  const retryAfterSeconds = Math.max(1, Math.ceil((result.reset - Date.now()) / 1000));
  return { allowed: false, retryAfterSeconds };
}
