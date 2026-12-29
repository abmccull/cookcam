import { Router, Request, Response } from 'express';
import { supabase, createAuthenticatedClient, supabaseServiceRole } from '../index';
import { authenticateUser, AuthenticatedRequest } from '../middleware/auth';
import { logger } from '../utils/logger';
import { resolveXpAward } from '../utils/xpAwards';

const router = Router();

// Add XP to user (calls your SQL function)
router.post(
  '/add-xp',
  authenticateUser,
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { action, metadata = {} } = req.body;
      const userId = req.user?.id;

      if (!userId) {
        res.status(401).json({ error: 'User authentication required' });
        return;
      }

      if (!action) {
        res.status(400).json({ error: 'Action is required' });
        return;
      }

      // Clients cannot choose the XP amount. Awards come from the server map.
      const xp_amount = resolveXpAward(action);
      if (xp_amount <= 0) {
        res.status(400).json({ error: 'Unknown or invalid XP action' });
        return;
      }

      // Call your SQL function
      const { data, error } = await supabase.rpc('add_user_xp', {
        p_user_id: userId,
        p_xp_amount: xp_amount,
        p_action: action,
        p_metadata: metadata,
      });

      if (error) {
        logger.error('Error adding XP:', error);
        res.status(500).json({ error: 'Failed to add XP' });
        return;
      }

      res.json({
        success: true,
        result: data,
      });
    } catch (error: unknown) {
      logger.error('Add XP error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// Check daily streak (calls your SQL function)
router.post(
  '/check-streak',
  authenticateUser,
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const userId = req.user?.id;

      if (!userId) {
        res.status(401).json({ error: 'User authentication required' });
        return;
      }

      const { data, error } = await supabase.rpc('check_user_streak', {
        p_user_id: userId,
      });

      if (error) {
        logger.error('Error checking streak:', error);
        res.status(500).json({ error: 'Failed to check streak' });
        return;
      }

      res.json({
        success: true,
        streak_data: data,
      });
    } catch (error: unknown) {
      logger.error('Check streak error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// Get user progress and achievements
router.get(
  '/progress',
  authenticateUser,
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const userId = req.user?.id;

      if (!userId) {
        res.status(401).json({ error: 'User authentication required' });
        return;
      }
      const token = req.headers.authorization?.replace('Bearer ', '') || '';
      const userClient = createAuthenticatedClient(token);

      // Get user stats
      const { data: user } = await userClient
        .from('users')
        .select('level, xp, total_xp, streak_current, streak_shields')
        .eq('id', userId)
        .single();

      // Get user progress
      const { data: progress } = await userClient
        .from('user_progress')
        .select('*')
        .eq('user_id', userId)
        .single();

      // Get user achievements
      const { data: achievements } = await userClient
        .from('user_achievements')
        .select(
          `
        achievement_id,
        unlocked_at,
        achievements (
          id,
          name,
          description,
          type,
          points,
          badge_icon
        )
      `
        )
        .eq('user_id', userId);

      res.json({
        user_stats: user,
        recent_progress: progress || {},
        achievements: achievements || [],
      });
    } catch (error: unknown) {
      logger.error('Get progress error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// Get leaderboard
router.get('/leaderboard', async (req: Request, res: Response) => {
  try {
    const { type = 'global', period = 'weekly', limit = 50 } = req.query;

    logger.debug('🏆 Fetching leaderboard:', { type, period, limit });

    let leaderboard = [];

    // Try the new function first, fallback to manual queries
    try {
      const { data, error } = await supabase.rpc('get_leaderboard_data', {
        p_period: period as string,
        p_limit: parseInt(limit as string),
      });

      if (data && !error) {
        // Transform to expected frontend format
        leaderboard = (data || []).map((entry: any) => ({
          rank: entry.rank,
          xp_total: entry.xp_total || 0,
          xp_gained: entry.xp_gained || 0,
          movement: 0,
          users: {
            id: entry.user_id,
            name: entry.name,
            level: entry.level,
            avatar_url: entry.avatar_url,
            is_creator: entry.is_creator,
            creator_tier: entry.creator_tier,
          },
        }));

        // CRITICAL FIX: Filter out users with 0 period XP for daily/weekly
        if (period !== 'allTime') {
          leaderboard = leaderboard.filter((entry: any) => (entry.xp_gained || 0) > 0);
          // Re-rank after filtering
          leaderboard.forEach((entry: any, index: number) => {
            entry.rank = index + 1;
          });
        }
      } else {
        throw new Error('Function not available, using fallback');
      }
    } catch (funcError) {
      logger.warn('🔄 Using fallback leaderboard query:', { error: funcError });
      logger.debug('📊 Entering fallback logic for period:', { period });

      // Fallback: Direct query approach (don't pre-sort for period-specific queries)
      const baseQuery = supabase
        .from('users')
        .select('id, name, avatar_url, level, total_xp, xp, is_creator, creator_tier')
        .gt('total_xp', 0);

      const { data: users, error: queryError } = await baseQuery;

      if (queryError) {
        logger.error('❌ Fallback query error:', queryError);
        return res.status(500).json({ error: 'Failed to fetch leaderboard' });
      }

      // Calculate period-specific XP for all periods
      let periodStart: Date;
      const periodXpMap = new Map();

      if (period === 'daily') {
        periodStart = new Date();
        periodStart.setHours(0, 0, 0, 0);
      } else if (period === 'weekly') {
        periodStart = new Date();
        periodStart.setDate(periodStart.getDate() - periodStart.getDay());
        periodStart.setHours(0, 0, 0, 0);
      } else if (period === 'monthly') {
        periodStart = new Date();
        periodStart.setDate(1);
        periodStart.setHours(0, 0, 0, 0);
      } else {
        // allTime - no period filtering needed
        periodStart = new Date(0); // Beginning of time
      }

      // Get period XP for each user
      const userIds = (users || []).map((u) => u.id);

      if (period !== 'allTime') {
        logger.debug(`📊 Calculating ${period} XP since:`, {
          periodStart: periodStart.toISOString(),
        });

        const { data: periodProgress } = await supabase
          .from('user_progress')
          .select('user_id, xp_gained')
          .in('user_id', userIds)
          .gte('created_at', periodStart.toISOString());

        logger.debug(`📊 Found ${(periodProgress || []).length} XP entries for ${period}`);

        (periodProgress || []).forEach((progress) => {
          const currentXp = periodXpMap.get(progress.user_id) || 0;
          periodXpMap.set(progress.user_id, currentXp + progress.xp_gained);
        });

        logger.debug(`📊 Period XP map:`, Object.fromEntries(periodXpMap));
      }

      // Transform with period XP data
      leaderboard = (users || []).map((user) => {
        const periodXp = periodXpMap.get(user.id) || 0;
        return {
          rank: 1, // Will be set after sorting
          xp_total: period === 'allTime' ? user.total_xp || 0 : periodXp,
          xp_gained: period === 'allTime' ? user.total_xp || 0 : periodXp,
          movement: 0,
          users: {
            id: user.id,
            name: user.name,
            level: user.level,
            avatar_url: user.avatar_url,
            is_creator: user.is_creator,
            creator_tier: user.creator_tier,
          },
        };
      });

      // For period-specific leaderboards, only include users with XP in that period
      if (period !== 'allTime') {
        leaderboard = leaderboard.filter((entry) => (entry.xp_gained || 0) > 0);
      }

      // Sort by the appropriate XP value
      if (period === 'allTime') {
        leaderboard.sort((a, b) => (b.xp_total || 0) - (a.xp_total || 0));
      } else {
        leaderboard.sort((a, b) => (b.xp_gained || 0) - (a.xp_gained || 0));
      }

      // Apply limit after sorting
      leaderboard = leaderboard.slice(0, parseInt(limit as string));

      // Update ranks after sorting and limiting
      if (leaderboard) {
        leaderboard.forEach((entry, index) => {
          entry.rank = index + 1;
        });
      }
    }

    const finalLeaderboard = leaderboard || [];
    logger.debug(`✅ Leaderboard fetched: ${finalLeaderboard.length} entries for ${period}`);

    res.json({
      leaderboard: finalLeaderboard,
      metadata: {
        type,
        period,
        updated_at: new Date().toISOString(),
      },
    });
  } catch (error: unknown) {
    logger.error('Get leaderboard error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user's rank in leaderboard
router.get('/rank/:userId?', authenticateUser, async (req: Request, res: Response) => {
  try {
    const userId = req.params.userId || (req as AuthenticatedRequest).user?.id;

    if (!userId) {
      res.status(400).json({ error: 'User ID is required' });
      return;
    }
    const { period = 'weekly' } = req.query;

    logger.debug('📊 Getting user rank:', { userId, period });

    // Try to get rank from new function first
    try {
      const { data, error } = await supabase.rpc('get_user_rank', {
        p_user_id: userId,
        p_period: period as string,
      });

      if (data && !error) {
        return res.json({
          rank: data[0]?.user_rank || null,
          total_users: data[0]?.total_users || 0,
          user_xp: data[0]?.user_xp || 0,
          period_xp: data[0]?.period_xp || 0,
        });
      }
    } catch {
      logger.debug('Using fallback rank calculation');
    }

    // Fallback approach
    const { data: user } = await supabase
      .from('users')
      .select('total_xp')
      .eq('id', userId)
      .single();

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Count users with higher XP
    const { count } = await supabase
      .from('users')
      .select('*', { count: 'exact', head: true })
      .gt('total_xp', user.total_xp);

    const rank = (count || 0) + 1;

    // Get total users with XP > 0
    const { count: totalUsers } = await supabase
      .from('users')
      .select('*', { count: 'exact', head: true })
      .gt('total_xp', 0);

    res.json({
      rank,
      total_users: totalUsers || 0,
      user_xp: user.total_xp,
      period_xp: user.total_xp, // Fallback - same as total for now
    });
  } catch (error: unknown) {
    logger.error('Get user rank error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// TEMPORARY DEBUG ENDPOINT - Remove in production
router.get('/debug-xp', async (req: Request, res: Response) => {
  try {
    console.log('🔍 Debug XP endpoint called');

    // Get recent user_progress entries
    const { data: recentProgress, error: progressError } = await supabase
      .from('user_progress')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(10);

    // Get user's total XP
    const { data: users, error: usersError } = await supabase
      .from('users')
      .select('id, name, total_xp, level')
      .order('total_xp', { ascending: false })
      .limit(5);

    // Check today's XP specifically
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayISO = today.toISOString();

    const { data: todayProgress, error: todayError } = await supabase
      .from('user_progress')
      .select('user_id, xp_gained, action, created_at')
      .gte('created_at', todayISO);

    res.json({
      debug: 'XP Debug Data',
      timestamps: {
        now: new Date().toISOString(),
        todayStart: todayISO,
        weekStart: (() => {
          const d = new Date();
          d.setDate(d.getDate() - d.getDay());
          d.setHours(0, 0, 0, 0);
          return d.toISOString();
        })(),
      },
      recent_progress: recentProgress || [],
      top_users: users || [],
      today_progress: todayProgress || [],
      errors: {
        progressError: progressError?.message,
        usersError: usersError?.message,
        todayError: todayError?.message,
      },
    });
  } catch (error: unknown) {
    console.error('Debug XP error:', error);
    res.status(500).json({ error: 'Debug failed', details: error });
  }
});

// Test awarding XP to verify RLS fix
router.post('/test-award-xp', async (req, res) => {
  try {
    console.log('🧪 Testing XP award with service role client...');

    const testUserId = 'bbf490ea-3a74-41c8-a438-bb7ea311bcfa';
    const testAction = 'test_xp_award';
    const testXP = 5;

    console.log(`🧪 Test awarding ${testXP} XP to user ${testUserId} for action: ${testAction}`);

    // Use service role client for admin operations
    const { data, error } = await supabaseServiceRole.rpc('add_user_xp', {
      p_user_id: testUserId,
      p_action: testAction,
      p_xp_amount: testXP,
      p_metadata: { source: 'rls_test', timestamp: new Date().toISOString() },
    });

    if (error) {
      console.log('❌ Error adding test XP:', error);
      return res.status(500).json({
        success: false,
        error: error.message,
        details: error,
      });
    }

    console.log('✅ Successfully awarded test XP:', data);

    // Fetch updated user progress to verify
    const { data: progress, error: progressError } = await supabaseServiceRole
      .from('user_progress')
      .select('*')
      .eq('user_id', testUserId)
      .eq('action', testAction)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    res.json({
      success: true,
      result: data,
      newProgressEntry: progress || 'No progress entry found',
      progressError: progressError ? progressError.message : null,
    });
  } catch (error) {
    console.log('❌ Exception in test award XP:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export default router;
