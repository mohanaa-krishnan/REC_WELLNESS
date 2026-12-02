import { UnauthorizedException } from '@nestjs/common';

import { AuthService, hashRefreshToken } from './auth.service';
import { verifyPassword } from './password';

jest.mock('./password', () => ({
  hashPassword: jest.fn().mockResolvedValue('dummy-hash'),
  verifyPassword: jest.fn(),
}));

const verifyPasswordMock = verifyPassword as jest.MockedFunction<typeof verifyPassword>;

const activeUser = {
  id: 'user-1',
  email: 'student1.cse@rec.edu.in',
  fullName: 'Demo Student',
  role: 'STUDENT',
  status: 'ACTIVE',
  departmentId: 'dept-1',
  passwordHash: 'stored-hash',
};

function buildService() {
  const prisma = {
    user: {
      findUnique: jest.fn(),
      update: jest.fn().mockResolvedValue({}),
      findUniqueOrThrow: jest.fn(),
    },
    refreshToken: {
      create: jest.fn().mockResolvedValue({}),
      findUnique: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      update: jest.fn().mockResolvedValue({}),
    },
  };
  const jwt = { signAsync: jest.fn().mockResolvedValue('signed.access.token') };
  const settings: Record<string, unknown> = { JWT_ACCESS_TTL: '15m', REFRESH_TOKEN_TTL_DAYS: 7 };
  const config = { get: jest.fn((key: string) => settings[key]) };
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const service = new AuthService(
    prisma as never,
    jwt as never,
    config as never,
    audit as never,
  );
  return { service, prisma, jwt, audit };
}

describe('AuthService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('login', () => {
    it('returns tokens and stores only a hash of the refresh token', async () => {
      const { service, prisma } = buildService();
      prisma.user.findUnique.mockResolvedValue(activeUser);
      verifyPasswordMock.mockResolvedValue(true);

      const result = await service.login('Student1.CSE@rec.edu.in', 'RecDemo@2025', { ip: '1.2.3.4' });

      expect(result.accessToken).toBe('signed.access.token');
      expect(result.expiresIn).toBe(900);
      expect(result.user).toEqual({
        id: 'user-1',
        email: 'student1.cse@rec.edu.in',
        fullName: 'Demo Student',
        role: 'STUDENT',
        departmentId: 'dept-1',
      });
      expect(JSON.stringify(result)).not.toContain('stored-hash');

      const stored = prisma.refreshToken.create.mock.calls[0][0].data;
      expect(stored.tokenHash).toBe(hashRefreshToken(result.refreshToken));
      expect(stored.tokenHash).not.toBe(result.refreshToken);
      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'student1.cse@rec.edu.in' },
      });
    });

    it('rejects a wrong password with 401', async () => {
      const { service, prisma } = buildService();
      prisma.user.findUnique.mockResolvedValue(activeUser);
      verifyPasswordMock.mockResolvedValue(false);

      await expect(service.login(activeUser.email, 'wrong', {})).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(prisma.refreshToken.create).not.toHaveBeenCalled();
    });

    it('rejects an unknown email with 401 (and still verifies against a dummy hash)', async () => {
      const { service, prisma } = buildService();
      prisma.user.findUnique.mockResolvedValue(null);
      verifyPasswordMock.mockResolvedValue(false);

      await expect(service.login('nobody@rec.edu.in', 'whatever', {})).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(verifyPasswordMock).toHaveBeenCalledWith('dummy-hash', 'whatever');
    });

    it('rejects a suspended account even with the right password', async () => {
      const { service, prisma } = buildService();
      prisma.user.findUnique.mockResolvedValue({ ...activeUser, status: 'SUSPENDED' });
      verifyPasswordMock.mockResolvedValue(true);

      await expect(service.login(activeUser.email, 'RecDemo@2025', {})).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });
  });

  describe('refresh', () => {
    const futureDate = () => new Date(Date.now() + 60 * 60 * 1000);

    it('rotates: revokes the presented token and issues a new, different one', async () => {
      const { service, prisma } = buildService();
      prisma.refreshToken.findUnique.mockResolvedValue({
        id: 'rt-1',
        userId: 'user-1',
        revokedAt: null,
        expiresAt: futureDate(),
        user: activeUser,
      });

      const presented = 'presented-refresh-token-value-1234567890';
      const result = await service.refresh(presented, {});

      expect(prisma.refreshToken.findUnique).toHaveBeenCalledWith({
        where: { tokenHash: hashRefreshToken(presented) },
        include: { user: true },
      });
      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { id: 'rt-1', revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
      expect(prisma.refreshToken.create).toHaveBeenCalledTimes(1);
      expect(result.refreshToken).not.toBe(presented);
      expect(result.accessToken).toBe('signed.access.token');
    });

    it('rejects a revoked token and revokes every active token of that user (reuse detection)', async () => {
      const { service, prisma, audit } = buildService();
      prisma.refreshToken.findUnique.mockResolvedValue({
        id: 'rt-1',
        userId: 'user-1',
        revokedAt: new Date(),
        expiresAt: futureDate(),
        user: activeUser,
      });

      await expect(service.refresh('revoked-token-value-1234567890', {})).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { userId: 'user-1', revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
      expect(prisma.refreshToken.create).not.toHaveBeenCalled();
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'auth.refresh.reuse_detected' }),
      );
    });

    it('rejects an unknown token', async () => {
      const { service, prisma } = buildService();
      prisma.refreshToken.findUnique.mockResolvedValue(null);

      await expect(service.refresh('unknown-token-value-1234567890', {})).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });

    it('rejects an expired token', async () => {
      const { service, prisma } = buildService();
      prisma.refreshToken.findUnique.mockResolvedValue({
        id: 'rt-1',
        userId: 'user-1',
        revokedAt: null,
        expiresAt: new Date(Date.now() - 1000),
        user: activeUser,
      });

      await expect(service.refresh('expired-token-value-1234567890', {})).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(prisma.refreshToken.create).not.toHaveBeenCalled();
    });

    it('rejects when another request already consumed the token (race)', async () => {
      const { service, prisma } = buildService();
      prisma.refreshToken.findUnique.mockResolvedValue({
        id: 'rt-1',
        userId: 'user-1',
        revokedAt: null,
        expiresAt: futureDate(),
        user: activeUser,
      });
      prisma.refreshToken.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.refresh('raced-token-value-1234567890', {})).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(prisma.refreshToken.create).not.toHaveBeenCalled();
    });
  });

  describe('logout', () => {
    it('revokes an active refresh token', async () => {
      const { service, prisma } = buildService();
      prisma.refreshToken.findUnique.mockResolvedValue({ id: 'rt-1', userId: 'user-1', revokedAt: null });

      await expect(service.logout('some-refresh-token-1234567890', {})).resolves.toEqual({ success: true });
      expect(prisma.refreshToken.update).toHaveBeenCalledWith({
        where: { id: 'rt-1' },
        data: { revokedAt: expect.any(Date) },
      });
    });

    it('is idempotent for unknown tokens', async () => {
      const { service, prisma } = buildService();
      prisma.refreshToken.findUnique.mockResolvedValue(null);

      await expect(service.logout('unknown-1234567890123456', {})).resolves.toEqual({ success: true });
      expect(prisma.refreshToken.update).not.toHaveBeenCalled();
    });
  });
});
