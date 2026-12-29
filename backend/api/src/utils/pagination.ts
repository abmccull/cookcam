export interface PaginationParams {
  limit: number;
  offset: number;
  page: number;
}

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

function toPositiveInt(value: unknown, fallback: number): number {
  const parsed = typeof value === 'number' ? value : parseInt(String(value ?? ''), 10);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return fallback;
  }
  return Math.floor(parsed);
}

/**
 * Clamp list pagination so clients cannot request unbounded pages.
 */
export function clampPagination(
  query: { limit?: unknown; offset?: unknown; page?: unknown } = {},
  defaults: { limit?: number; maxLimit?: number } = {}
): PaginationParams {
  const maxLimit = defaults.maxLimit ?? MAX_LIMIT;
  const defaultLimit = defaults.limit ?? DEFAULT_LIMIT;

  const rawLimit =
    query.limit === undefined ? defaultLimit : toPositiveInt(query.limit, defaultLimit);
  const limit = Math.min(Math.max(rawLimit, 1), maxLimit);

  if (query.page !== undefined) {
    const page = Math.max(toPositiveInt(query.page, 1), 1);
    return {
      limit,
      page,
      offset: (page - 1) * limit,
    };
  }

  const offset = toPositiveInt(query.offset, 0);
  return {
    limit,
    offset,
    page: Math.floor(offset / limit) + 1,
  };
}
