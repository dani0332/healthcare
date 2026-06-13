import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { getEnvironment } from '../../../config/environment';
import { RefreshFamilyRecord } from '../auth.types';

type StoredValue = {
  value: string;
  expiresAt: number;
};

@Injectable()
export class AuthTokenStoreService implements OnModuleDestroy {
  private readonly logger = new Logger(AuthTokenStoreService.name);
  private readonly memory = new Map<string, StoredValue>();
  private readonly userFamilies = new Map<string, Set<string>>();
  private redis: Redis | null = null;
  private redisReady = false;
  private redisUnavailableLogged = false;

  constructor() {
    const env = getEnvironment();
    if (env.redisUrl) {
      this.redis = new Redis(env.redisUrl, {
        lazyConnect: true,
        enableOfflineQueue: false,
        maxRetriesPerRequest: 1,
        retryStrategy: () => null,
        reconnectOnError: () => false,
      });
    }
  }

  async onModuleDestroy() {
    if (this.redis) {
      await this.redis.quit().catch(() => undefined);
    }
  }

  private async ensureRedis() {
    if (!this.redis || this.redisReady) {
      return this.redis;
    }

    try {
      await this.redis.connect();
      this.redisReady = true;
      this.redisUnavailableLogged = false;
      this.logger.log('Redis connected for auth session store.');
    } catch (error) {
      this.logRedisUnavailable((error as Error).message);
      this.redis.disconnect(false);
      this.redis = null;
      this.redisReady = false;
    }

    return this.redis;
  }

  private async withRedis<T>(fallback: () => Promise<T>, action: (redis: Redis) => Promise<T>) {
    const redis = await this.ensureRedis();
    if (!redis) {
      return fallback();
    }

    try {
      return await action(redis);
    } catch (error) {
      this.logRedisUnavailable((error as Error).message);
      redis.disconnect(false);
      this.redis = null;
      this.redisReady = false;
      return fallback();
    }
  }

  private logRedisUnavailable(message: string) {
    if (this.redisUnavailableLogged) {
      return;
    }

    this.redisUnavailableLogged = true;
    this.logger.warn(`Redis unavailable, using in-memory auth store: ${message}`);
  }

  private memorySet(key: string, value: string, ttlSeconds: number) {
    this.memory.set(key, {
      value,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  }

  private memoryGet(key: string) {
    const stored = this.memory.get(key);
    if (!stored) {
      return null;
    }

    if (stored.expiresAt <= Date.now()) {
      this.memory.delete(key);
      return null;
    }

    return stored.value;
  }

  private memoryDel(key: string) {
    this.memory.delete(key);
  }

  private memorySetUserFamily(userId: string, familyId: string) {
    const existing = this.userFamilies.get(userId) ?? new Set<string>();
    existing.add(familyId);
    this.userFamilies.set(userId, existing);
  }

  private memoryDeleteUserFamily(userId: string, familyId: string) {
    const existing = this.userFamilies.get(userId);
    if (!existing) {
      return;
    }

    existing.delete(familyId);
    if (existing.size === 0) {
      this.userFamilies.delete(userId);
    }
  }

  private memoryListFamilies(userId: string) {
    return Array.from(this.userFamilies.get(userId) ?? []);
  }

  private readonly familyKey = (familyId: string) => `auth:family:${familyId}`;
  private readonly userFamiliesKey = (userId: string) => `auth:user:${userId}:families`;
  private readonly accessBlacklistKey = (jti: string) => `auth:access:blacklist:${jti}`;

  async storeFamily(record: RefreshFamilyRecord, ttlSeconds: number) {
    const familyId = record.sessionId;
    const key = this.familyKey(record.sessionId);

    return this.withRedis(
      async () => {
        this.memorySet(key, JSON.stringify(record), ttlSeconds);
        this.memorySetUserFamily(record.userId, familyId);
        return record;
      },
      async (redis) => {
        await redis.set(key, JSON.stringify(record), 'EX', ttlSeconds);
        await redis.sadd(this.userFamiliesKey(record.userId), familyId);
        await redis.expire(this.userFamiliesKey(record.userId), ttlSeconds);
        return record;
      },
    );
  }

  async getFamily(familyId: string): Promise<RefreshFamilyRecord | null> {
    const key = this.familyKey(familyId);

    return this.withRedis(
      async () => {
        const raw = this.memoryGet(key);
        return raw ? (JSON.parse(raw) as RefreshFamilyRecord) : null;
      },
      async (redis) => {
        const raw = await redis.get(key);
        return raw ? (JSON.parse(raw) as RefreshFamilyRecord) : null;
      },
    );
  }

  async updateFamily(record: RefreshFamilyRecord, ttlSeconds: number) {
    return this.storeFamily(record, ttlSeconds);
  }

  async revokeFamily(userId: string, familyId: string) {
    const key = this.familyKey(familyId);

    return this.withRedis(
      async () => {
        this.memoryDel(key);
        this.memoryDeleteUserFamily(userId, familyId);
        return true;
      },
      async (redis) => {
        await redis.del(key);
        await redis.srem(this.userFamiliesKey(userId), familyId);
        return true;
      },
    );
  }

  async revokeAllFamilies(userId: string) {
    return this.withRedis(
      async () => {
        const families = this.memoryListFamilies(userId);
        families.forEach((familyId) => this.memoryDel(this.familyKey(familyId)));
        this.userFamilies.delete(userId);
        return true;
      },
      async (redis) => {
        const families = await redis.smembers(this.userFamiliesKey(userId));
        if (families.length > 0) {
          const pipeline = redis.pipeline();
          families.forEach((familyId) => pipeline.del(this.familyKey(familyId)));
          pipeline.del(this.userFamiliesKey(userId));
          await pipeline.exec();
        }
        return true;
      },
    );
  }

  async blacklistAccessToken(jti: string, ttlSeconds: number) {
    const key = this.accessBlacklistKey(jti);
    return this.withRedis(
      async () => {
        this.memorySet(key, '1', ttlSeconds);
        return true;
      },
      async (redis) => {
        await redis.set(key, '1', 'EX', ttlSeconds);
        return true;
      },
    );
  }

  async isAccessTokenBlacklisted(jti: string) {
    const key = this.accessBlacklistKey(jti);
    return this.withRedis(
      async () => this.memoryGet(key) !== null,
      async (redis) => (await redis.get(key)) !== null,
    );
  }
}
