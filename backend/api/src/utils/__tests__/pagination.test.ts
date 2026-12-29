import { clampPagination } from '../pagination';

describe('clampPagination', () => {
  it('uses defaults when query values are missing', () => {
    expect(clampPagination()).toEqual({ limit: 20, offset: 0, page: 1 });
  });

  it('caps limit at the configured maximum', () => {
    expect(clampPagination({ limit: 500 }).limit).toBe(100);
    expect(clampPagination({ limit: 0 }).limit).toBe(1);
  });

  it('derives offset from page numbers', () => {
    expect(clampPagination({ page: 3, limit: 10 })).toEqual({
      limit: 10,
      offset: 20,
      page: 3,
    });
  });

  it('falls back when values are not numeric', () => {
    expect(clampPagination({ limit: 'nope', offset: '-4' })).toEqual({
      limit: 20,
      offset: 0,
      page: 1,
    });
  });
});
