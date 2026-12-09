import { fitMichaelisMenten, generateKineticsData, michaelisMentenRate } from "./kineticsLabUtils.js";

describe("Michaelis–Menten lab calculations", () => {
  test("matches boundary behavior and the half-saturation definition", () => {
    expect(michaelisMentenRate(0, 100, 50)).toBe(0);
    expect(michaelisMentenRate(50, 100, 50)).toBe(50);
    expect(michaelisMentenRate(1e12, 100, 50)).toBeCloseTo(100, 6);
  });

  test("generates synthetic data with Vmax = kcat × enzyme concentration", () => {
    const generated = generateKineticsData({ enzymeConcentration: 2, kcat: 40, km: 20, substrateMax: 40, step: 10 });
    expect(generated).toMatchObject({ valid: true, Vmax: 80 });
    expect(generated.data).toEqual([
      { S: 0, v: 0 }, { S: 10, v: 26.6667 }, { S: 20, v: 40 },
      { S: 30, v: 48 }, { S: 40, v: 53.3333 },
    ]);
  });

  test("keeps injected bounded noise deterministic and rejects invalid or excessive grids", () => {
    const options = { enzymeConcentration: 1, kcat: 100, km: 50, substrateMax: 100, step: 50, noise: true, random: () => 1 };
    expect(generateKineticsData(options).data[1].v).toBe(54);
    expect(generateKineticsData({ ...options, step: 0 }).valid).toBe(false);
    expect(generateKineticsData({ ...options, step: 0.01 }).valid).toBe(false);
  });

  test("fits a clean synthetic curve and handles missing or invalid observations", () => {
    const data = Array.from({ length: 16 }, (_, index) => {
      const S = index * 20;
      return { S, v: michaelisMentenRate(S, 200, 80) };
    });
    const fit = fitMichaelisMenten(data);
    expect(fit.Vmax).toBeCloseTo(200, 0);
    expect(fit.Km).toBeCloseTo(80, 0);
    expect(fit.rmse).toBeLessThan(2);
    expect(fitMichaelisMenten([])).toBeNull();
    expect(fitMichaelisMenten([{ S: -1, v: 2 }])).toBeNull();
  });
});
