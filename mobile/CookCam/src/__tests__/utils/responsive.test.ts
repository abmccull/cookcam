import {
  getResponsiveFontSize,
  getResponsiveHeight,
  getResponsiveWidth,
  getDeviceType,
  isTablet,
  scale,
  verticalScale,
} from "../../utils/responsive";

describe("responsive utilities", () => {
  it("scales width and height from the captured screen size", () => {
    expect(getResponsiveWidth(50)).toBe(scale(50));
    expect(getResponsiveHeight(10)).toBe(verticalScale(10));
    expect(getResponsiveWidth(50)).toBeGreaterThan(0);
    expect(getResponsiveHeight(10)).toBeGreaterThan(0);
  });

  it("returns a positive scaled font size", () => {
    const result = getResponsiveFontSize(16);
    expect(typeof result).toBe("number");
    expect(result).toBeGreaterThan(0);
  });

  it("returns a known device classification", () => {
    expect(typeof isTablet()).toBe("boolean");
    expect(["small", "medium", "large", "tablet"]).toContain(getDeviceType());
  });
});
