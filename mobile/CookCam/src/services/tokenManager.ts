import { supabase } from "./supabase";
import { secureStorage, SECURE_KEYS } from "./secureStorage";
import logger from "../utils/logger";

/**
 * Session helper used by useTokenExpiration.
 * Reads the current Supabase session and refreshes it when needed.
 */
class TokenManager {
  private static instance: TokenManager;

  private constructor() {}

  public static getInstance(): TokenManager {
    if (!TokenManager.instance) {
      TokenManager.instance = new TokenManager();
    }
    return TokenManager.instance;
  }

  public async isTokenExpired(): Promise<boolean> {
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error || !data.session) {
        return true;
      }

      const expiresAt = data.session.expires_at;
      if (!expiresAt) {
        return false;
      }

      const nowSeconds = Math.floor(Date.now() / 1000);
      return expiresAt - nowSeconds < 60;
    } catch (error) {
      logger.error("Failed to check token expiration", { error });
      return true;
    }
  }

  public async refreshToken(): Promise<string | null> {
    try {
      const { data, error } = await supabase.auth.refreshSession();
      if (error || !data.session?.access_token) {
        logger.warn("Token refresh failed", { error: error?.message });
        return null;
      }

      await secureStorage.setSecureItem(
        SECURE_KEYS.ACCESS_TOKEN,
        data.session.access_token,
      );
      if (data.session.refresh_token) {
        await secureStorage.setSecureItem(
          SECURE_KEYS.REFRESH_TOKEN,
          data.session.refresh_token,
        );
      }

      return data.session.access_token;
    } catch (error) {
      logger.error("Token refresh error", { error });
      return null;
    }
  }

  public async forceRefresh(): Promise<string | null> {
    return this.refreshToken();
  }
}

export default TokenManager;
