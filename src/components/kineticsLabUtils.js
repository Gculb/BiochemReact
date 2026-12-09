/** Michaelis–Menten initial-rate model for a single-substrate reaction. */
export function michaelisMentenRate(substrate, vmax, km) {
  return (vmax * substrate) / (km + substrate);
}

/**
 * Generate synthetic initial-rate observations. Optional random injection keeps
 * the bounded noise model reproducible in tests and demonstrations.
 */
export function generateKineticsData({
  enzymeConcentration,
  kcat,
  km,
  substrateMax,
  step,
  noise = false,
  random = Math.random,
}) {
  const values = [enzymeConcentration, kcat, km, substrateMax, step].map(Number);
  if (!values.every(Number.isFinite) || enzymeConcentration <= 0 || kcat <= 0 || km <= 0 || substrateMax < 0 || step <= 0) {
    return { valid: false, message: "Use positive enzyme, kcat, Km, and step values, with a non-negative substrate maximum." };
  }
  if (Math.ceil(substrateMax / step) > 1000) {
    return { valid: false, message: "Choose a larger step so the dataset contains no more than 1001 points." };
  }

  const vmax = enzymeConcentration * kcat;
  const data = [];
  for (let substrate = 0; substrate <= substrateMax + 1e-9; substrate += step) {
    let velocity = michaelisMentenRate(substrate, vmax, km);
    if (noise) velocity *= 1 + (random() * 2 - 1) * 0.08;
    data.push({ S: Number(substrate.toFixed(3)), v: Number(velocity.toFixed(4)) });
  }
  return { valid: true, data, Vmax: vmax };
}

/**
 * Fit Vmax and Km using the lab's bounded coarse grid search and report SSE/RMSE.
 * The returned parameters are estimates on the search grid, not experimental inference.
 */
export function fitMichaelisMenten(data) {
  if (!Array.isArray(data) || data.length === 0) return null;
  if (!data.every(point => Number.isFinite(point.S) && point.S >= 0 && Number.isFinite(point.v) && point.v >= 0)) return null;

  let best = { err: Infinity, kmTest: 0, vmaxTest: 0 };
  for (let kmTest = 1; kmTest <= 500; kmTest += 1) {
    for (let vmaxTest = 1; vmaxTest <= 1000; vmaxTest += 5) {
      let err = 0;
      for (const point of data) {
        const predicted = michaelisMentenRate(point.S, vmaxTest, kmTest);
        err += (predicted - point.v) ** 2;
      }
      if (err < best.err) best = { err, kmTest, vmaxTest };
    }
  }
  const coarseBest = best;
  const minKm = Math.max(1, coarseBest.kmTest - 2);
  const maxKm = Math.min(500, coarseBest.kmTest + 2);
  const minVmax = Math.max(1, coarseBest.vmaxTest - 5);
  const maxVmax = Math.min(1000, coarseBest.vmaxTest + 5);
  for (let kmTest = minKm; kmTest <= maxKm + 1e-9; kmTest += 0.1) {
    for (let vmaxTest = minVmax; vmaxTest <= maxVmax + 1e-9; vmaxTest += 0.1) {
      let err = 0;
      for (const point of data) {
        const predicted = michaelisMentenRate(point.S, vmaxTest, kmTest);
        err += (predicted - point.v) ** 2;
      }
      if (err < best.err) best = { err, kmTest, vmaxTest };
    }
  }
  return { Vmax: best.vmaxTest, Km: best.kmTest, err: best.err, rmse: Math.sqrt(best.err / data.length) };
}
