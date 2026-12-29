import { Request, Response, NextFunction } from 'express';
import jwt, { SignOptions } from 'jsonwebtoken';
import { logger } from '../utils/logger';
import { supabase } from '../index';

function resolveJwtSecret(name: 'JWT_SECRET' | 'JWT_REFRESH_SECRET', fallback: string): string {
  const value = process.env[name];
  if (value) {
    return value;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error(`${name} must be set in production`);
  }
  return fallback;
}

const JWT_SECRET = resolveJwtSecret('JWT_SECRET', 'fallback-jwt-secret-key-for-development');
const JWT_REFRESH_SECRET = resolveJwtSecret(
  'JWT_REFRESH_SECRET',
  'fallback-refresh-secret-key-for-development'
);
const JWT_EXPIRY = process.env.JWT_EXPIRY || '1h';
const JWT_REFRESH_EXPIRY = process.env.JWT_REFRESH_EXPIRY || '7d';

interface TokenPayload {
  userId: string;
  email: string;
  type: 'access' | 'refresh';
}

// Generate access token
export const generateAccessToken = (userId: string, email: string): string => {
  const payload: TokenPayload = { userId, email, type: 'access' };
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRY } as SignOptions);
};

// Generate refresh token
export const generateRefreshToken = (userId: string, email: string): string => {
  const payload: TokenPayload = { userId, email, type: 'refresh' };
  return jwt.sign(payload, JWT_REFRESH_SECRET, { expiresIn: JWT_REFRESH_EXPIRY } as SignOptions);
};

// Verify access token
export const verifyAccessToken = (token: string): TokenPayload => {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as TokenPayload;
    if (decoded.type !== 'access') {
      throw new Error('Invalid token type');
    }
    return decoded;
  } catch {
    throw new Error('Invalid or expired token');
  }
};

// Verify refresh token
export const verifyRefreshToken = (token: string): TokenPayload => {
  try {
    const decoded = jwt.verify(token, JWT_REFRESH_SECRET) as TokenPayload;
    if (decoded.type !== 'refresh') {
      throw new Error('Invalid token type');
    }
    return decoded;
  } catch {
    throw new Error('Invalid or expired refresh token');
  }
};

export interface AuthenticatedRequest extends Request {
  user?: { id: string; email?: string } | undefined;
  isFreeTier?: boolean;
}

export const authenticateUser = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const token = authHeader.substring(7);

    // Demo mode removed - using Supabase auth only

    // Production mode - use Supabase auth validation
    try {
      logger.debug('🔐 Validating Supabase token');

      const {
        data: { user },
        error,
      } = await supabase.auth.getUser(token);

      if (error || !user) {
        logger.warn('❌ Supabase token validation failed:', {
          error: error?.message,
        });
        res.status(401).json({
          error: 'Token expired or invalid',
          code: 'TOKEN_EXPIRED',
          message: 'Please refresh your session',
        });
        return;
      }

      logger.debug('✅ Supabase token validation successful');

      req.user = {
        id: user.id,
        ...(user.email && { email: user.email }),
      };
      next();
    } catch (validationError: unknown) {
      logger.error('❌ Supabase token validation error:', {
        error: validationError instanceof Error ? validationError.message : 'Unknown error',
      });

      res.status(401).json({
        error: 'Token expired or invalid',
        code: 'TOKEN_EXPIRED',
        message: 'Please refresh your session',
      });
      return;
    }
  } catch (error: unknown) {
    logger.error('Auth middleware error', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    res.status(401).json({ error: 'Authentication failed' });
    return;
  }
};

// Optional authentication - allows both authenticated and guest users
export const optionalAuth = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    logger.debug('OptionalAuth middleware called for:', { path: req.path });
    const authHeader = req.headers.authorization;

    // No auth header = continue as guest
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      logger.debug('No auth header - continuing as guest');
      req.user = undefined;
      req.isFreeTier = true;
      return next();
    }

    const token = authHeader.substring(7);

    // Demo mode removed - using Supabase auth only

    // Production mode - use Supabase auth validation for optional auth
    try {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser(token);

      if (error || !user) {
        logger.debug('Invalid token - continuing as guest');
        req.user = undefined;
        req.isFreeTier = true;
        return next();
      } else {
        logger.debug('Valid token - authenticated user');
        req.user = {
          id: user.id,
          ...(user.email && { email: user.email }),
        };
        req.isFreeTier = false;
        return next();
      }
    } catch {
      // Invalid token = continue as guest (don't fail)
      logger.debug('Token validation error - continuing as guest');
      req.user = undefined;
      req.isFreeTier = true;
      next();
    }
  } catch (error: unknown) {
    logger.error('Optional auth middleware error', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    // Even on error, continue as guest
    logger.debug('Error in optionalAuth - continuing as guest');
    req.user = undefined;
    req.isFreeTier = true;
    next();
  }
};
