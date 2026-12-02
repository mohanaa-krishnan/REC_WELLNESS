import { createHash, randomBytes } from 'node:crypto';

import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { UserStatus } from '@prisma/client';
import type { LoginResponse, RefreshResponse, UserView } from '@rec/shared-types';

import { AuditService } from '../audit/audit.service';
import { type Env, ttlToSeconds } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';
import { toUserSummary, toUserView, userViewInclude } from '../users/user.mapper';

import { hashPassword, verifyPassword } from './password';

export interface ClientMeta {
  ip?: string | null;
  userAgent?: string | null;
}

const INVALID_CREDENTIALS = 'Invalid email or password';
const INVALID_REFRESH = 'Invalid or expired refresh token';

export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class AuthService {
  private dummyHash: Promise<string> | undefined;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService<Env, true>,
    private readonly audit: AuditService,
  ) {}

  async login(email: string, password: string, meta: ClientMeta): Promise<LoginResponse> {
    const user = await this.prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });

    // Always run one argon2 verification so response time does not reveal whether the email exists.
    const hashToCheck = user?.passwordHash ?? (await this.getDummyHash());
    const passwordOk = await verifyPassword(hashToCheck, password);

    if (!user || !passwordOk || user.status !== UserStatus.ACTIVE) {
      await this.audit.record({
        actorId: user?.id ?? null,
        action: 'auth.login.failed',
        entityType: 'Auth',
        entityId: user?.id ?? null,
        metadata: { reason: !user || !passwordOk ? 'bad_credentials' : 'account_inactive' },
        ip: meta.ip ?? null,
      });
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }

    const tokens = await this.issueTokens(user.id, user.role, meta);
    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    await this.audit.record({
      actorId: user.id,
      action: 'auth.login',
      entityType: 'Auth',
      entityId: user.id,
      ip: meta.ip ?? null,
    });

    return { ...tokens, user: toUserSummary(user) };
  }

  /**
   * Rotates the refresh token: the presented token is revoked and a new pair is issued.
   * Presenting an already-revoked token is treated as theft/reuse and revokes ALL of that user's tokens.
   */
  async refresh(refreshToken: string, meta: ClientMeta): Promise<RefreshResponse> {
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashRefreshToken(refreshToken) },
      include: { user: true },
    });

    if (!stored) {
      throw new UnauthorizedException(INVALID_REFRESH);
    }

    if (stored.revokedAt) {
      await this.prisma.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await this.audit.record({
        actorId: stored.userId,
        action: 'auth.refresh.reuse_detected',
        entityType: 'Auth',
        entityId: stored.userId,
        ip: meta.ip ?? null,
      });
      throw new UnauthorizedException(INVALID_REFRESH);
    }

    if (stored.expiresAt.getTime() <= Date.now() || stored.user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException(INVALID_REFRESH);
    }

    // Conditional update guards against two concurrent refreshes using the same token.
    const revoked = await this.prisma.refreshToken.updateMany({
      where: { id: stored.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (revoked.count !== 1) {
      throw new UnauthorizedException(INVALID_REFRESH);
    }

    return this.issueTokens(stored.userId, stored.user.role, meta);
  }

  async logout(refreshToken: string, meta: ClientMeta): Promise<{ success: true }> {
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashRefreshToken(refreshToken) },
    });
    if (stored && !stored.revokedAt) {
      await this.prisma.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: new Date() },
      });
      await this.audit.record({
        actorId: stored.userId,
        action: 'auth.logout',
        entityType: 'Auth',
        entityId: stored.userId,
        ip: meta.ip ?? null,
      });
    }
    // Idempotent: unknown/already revoked tokens still return success.
    return { success: true };
  }

  async me(userId: string): Promise<UserView> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: userViewInclude,
    });
    return toUserView(user);
  }

  private async issueTokens(
    userId: string,
    role: string,
    meta: ClientMeta,
  ): Promise<RefreshResponse> {
    const accessTtl = this.config.get('JWT_ACCESS_TTL', { infer: true });
    const refreshDays = this.config.get('REFRESH_TOKEN_TTL_DAYS', { infer: true });

    const accessToken = await this.jwt.signAsync({ sub: userId, role }, { expiresIn: accessTtl });

    const refreshToken = randomBytes(48).toString('base64url');
    await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash: hashRefreshToken(refreshToken),
        expiresAt: new Date(Date.now() + refreshDays * 24 * 60 * 60 * 1000),
        userAgent: meta.userAgent?.slice(0, 255) ?? null,
        ip: meta.ip ?? null,
      },
    });

    return { accessToken, refreshToken, expiresIn: ttlToSeconds(accessTtl) };
  }

  private getDummyHash(): Promise<string> {
    this.dummyHash ??= hashPassword(randomBytes(16).toString('hex'));
    return this.dummyHash;
  }
}
