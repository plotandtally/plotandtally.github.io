// Plot & Tally free calculators: pure functions (tested by test_calc.py via node)
const PT = {
  r2: x => Math.round((x + Number.EPSILON) * 100) / 100,
  foodCost(plate, price, target, commission) {
    const pct = price > 0 ? plate / price * 100 : NaN;
    const suggested = target > 0 ? plate / (target / 100) : NaN;
    const profit = price - plate;
    const delivery = commission < 100 ? price / (1 - commission / 100) : NaN;
    return { pct, suggested, profit, delivery };
  },
  yieldCost(packPrice, packQty, yieldPct) {
    return packQty > 0 && yieldPct > 0 ? packPrice / packQty / (yieldPct / 100) : NaN;
  },
  lawn(sqft, rate, minimum, minutes, target) {
    const raw = sqft / 1000 * rate;
    const visit = Math.max(raw, minimum);
    const hourly = minutes > 0 ? visit / (minutes / 60) : NaN;
    return { raw, visit, hourly, ok: hourly >= target,
             weekly: visit * 4.33, biweekly: visit * 2.17,
             minForTarget: target * minutes / 60 };
  },
  delivery(price, plate, commission, step) {
    const c = commission / 100;
    const list = c < 1 ? price / (1 - c) : NaN;
    const rounded = step > 0 ? Math.ceil(list / step - 1e-9) * step : list;
    const netSame = price * (1 - c);
    return { list, rounded, netSame, profitIn: price - plate, profitSame: netSame - plate,
             profitList: rounded * (1 - c) - plate, pctApp: netSame > 0 ? plate / netSame * 100 : NaN };
  },
  bakery(ingredients, units, packaging, minutes, wage, overheadPct, marginPct) {
    const labor = minutes / 60 * wage;
    const batch = (ingredients + labor) * (1 + overheadPct / 100);
    const unitCost = units > 0 ? batch / units + packaging : NaN;
    const price = marginPct < 100 ? unitCost / (1 - marginPct / 100) : NaN;
    return { labor, batch, unitCost, price, profit: price - unitCost, dozen: price * 12 };
  },
  snow(sqft, rate, minimum, depthMult, minutes, target, events, seasonDisc) {
    const raw = sqft / 1000 * rate * depthMult;
    const push = Math.max(raw, minimum);
    const hourly = minutes > 0 ? push / (minutes / 60) : NaN;
    const season = push * events * (1 - seasonDisc / 100);
    return { raw, push, hourly, ok: hourly >= target, season, monthly: season / 4, minForTarget: target * minutes / 60 };
  },
  coffee(ingredients, packaging, price, target, perDay, days) {
    const cost = ingredients + packaging;
    const pct = price > 0 ? cost / price * 100 : NaN;
    const suggested = target > 0 ? cost / (target / 100) : NaN;
    const profit = price - cost;
    return { cost, pct, suggested, profit, monthly: profit * perDay * days };
  },
  catering(foodPerGuest, guests, disposables, target, hours, wage) {
    const labor = hours * wage;
    const laborPerGuest = guests > 0 ? labor / guests : NaN;
    const perGuest = target > 0 ? foodPerGuest / (target / 100) + disposables + laborPerGuest : NaN;
    const total = perGuest * guests;
    const cost = (foodPerGuest + disposables) * guests + labor;
    return { labor, laborPerGuest, perGuest, total, cost, profit: total - cost,
             foodPct: perGuest > 0 ? foodPerGuest / perGuest * 100 : NaN };
  },
  pwash(houseSqft, houseRate, storyMult, driveSqft, driveRate, heavyPct, minimum, hours, target) {
    const house = houseSqft * houseRate * storyMult;
    const drive = driveSqft * driveRate;
    const subtotal = (house + drive) * (1 + heavyPct / 100);
    const price = Math.max(subtotal, minimum);
    const area = houseSqft + driveSqft;
    const hourly = hours > 0 ? price / hours : NaN;
    return { house, drive, subtotal, price, minApplied: subtotal < minimum,
             perSqft: area > 0 ? price / area : NaN, hourly, ok: hourly >= target, minForTarget: target * hours };
  }
};
if (typeof module !== "undefined") module.exports = PT;
