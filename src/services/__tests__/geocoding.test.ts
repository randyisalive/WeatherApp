import { describe, expect, it } from "vitest";
import { buildWeatherPath, DEFAULT_LOCATION, parseCoordinatesQuery } from "../geocoding";

describe("geocoding helpers", () => {
  it("parses valid lat,lon coordinate queries", () => {
    expect(parseCoordinatesQuery("35.6762, 139.6503")).toEqual({ lat: 35.6762, lon: 139.6503 });
    expect(parseCoordinatesQuery("-6.2,106.8")).toEqual({ lat: -6.2, lon: 106.8 });
  });

  it("rejects out-of-range or malformed coordinates", () => {
    expect(parseCoordinatesQuery("95, 10")).toBeNull();
    expect(parseCoordinatesQuery("10, 200")).toBeNull();
    expect(parseCoordinatesQuery("Tokyo")).toBeNull();
  });

  it("builds shareable weather paths", () => {
    const path = buildWeatherPath(DEFAULT_LOCATION);
    expect(path).toContain("/weather/jakarta-id?");
    expect(path).toContain("lat=-6.209");
    expect(path).toContain("lon=106.846");
    expect(path).toContain("name=Jakarta");
  });
});
