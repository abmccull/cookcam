import { normalizeRecipe } from "../../utils/recipeTypes";
import {
  asAxiosLikeError,
  getUnknownErrorMessage,
} from "../../types/navigation";
import { XP_VALUES } from "../../context/GamificationContext";

jest.mock("../../context/AuthContext", () => ({
  useAuth: () => ({ user: null }),
}));

jest.mock("../../services/gamificationService", () => ({
  __esModule: true,
  default: {},
}));

jest.mock("../../services/streakService", () => ({
  StreakService: {},
}));

describe("normalizeRecipe", () => {
  it("fills required recipe fields from a partial payload", () => {
    const recipe = normalizeRecipe({
      id: "r1",
      title: "Tomato Pasta",
      cookingTime: "30 min",
      cuisine: "Italian",
    });

    expect(recipe.ingredients).toEqual([]);
    expect(recipe.tags).toEqual([]);
    expect(recipe.cuisineType).toBe("Italian");
    expect(recipe.prepTime).toBe(15);
    expect(recipe.cookTime).toBe(15);
  });
});

describe("XP_VALUES", () => {
  it("keeps scan and recipe completion awards in the expected range", () => {
    expect(XP_VALUES.SCAN_INGREDIENTS).toBeGreaterThan(0);
    expect(XP_VALUES.COMPLETE_RECIPE).toBeGreaterThan(XP_VALUES.SCAN_INGREDIENTS);
  });
});

describe("error helpers", () => {
  it("extracts messages from unknown failures", () => {
    expect(getUnknownErrorMessage(new Error("network down"))).toBe("network down");
    expect(getUnknownErrorMessage({ message: "bad request" })).toBe("bad request");
    expect(asAxiosLikeError("timeout").message).toBe("timeout");
  });
});
