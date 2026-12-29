import { analyticsService } from "../../services/analyticsService";

jest.mock("../../services/supabaseClient", () => ({
  supabase: {
    from: jest.fn(() => ({
      insert: jest.fn(() => Promise.resolve({ error: null })),
    })),
  },
}));

jest.mock("../../services/cookCamApi", () => ({
  cookCamApi: {
    trackAnalytics: jest.fn(async () => ({ success: true })),
  },
}));

describe("analyticsService", () => {
  afterAll(() => {
    analyticsService.destroy();
  });

  it("tracks a named event without throwing", async () => {
    await expect(
      analyticsService.trackEvent("recipe_viewed", { recipe_id: "recipe-123" }),
    ).resolves.toBeUndefined();
  });

  it("tracks an event with no properties", async () => {
    await expect(analyticsService.trackEvent("app_opened")).resolves.toBeUndefined();
  });
});
