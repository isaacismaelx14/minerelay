import { Injectable, Logger } from '@nestjs/common';

/**
 * Discord OAuth access tokens expire after about a week. Better Auth refreshes
 * them with the stored refresh token and persists the new pair.
 */
@Injectable()
export class DiscordAccessTokenService {
  private readonly logger = new Logger(DiscordAccessTokenService.name);

  async getAccessToken(userId: string): Promise<string | null> {
    try {
      // Lazy import keeps Better Auth's ESM bundle out of unit-test module graphs.
      const { auth } = await import('../auth/auth.config');
      const tokens = await auth.api.getAccessToken({
        body: { providerId: 'discord', userId },
      });
      return tokens.accessToken || null;
    } catch (error) {
      this.logger.warn(
        `Could not resolve Discord access token for user=${userId}: ${(error as Error).message}`,
      );
      return null;
    }
  }
}
