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
  },
  cake(ingredients, supplies, hours, wage, overheadPct, marginPct, servings) {
    const labor = hours * wage;
    const cost = (ingredients + supplies + labor) * (1 + overheadPct / 100);
    const price = marginPct < 100 ? cost / (1 - marginPct / 100) : NaN;
    return { labor, cost, price, profit: price - cost, perServing: servings > 0 ? price / servings : NaN,
             costPerServing: servings > 0 ? cost / servings : NaN };
  },
  craft(materials, minutes, wage, overheadPct, packaging, feePct, feeFixed, marginPct) {
    const labor = minutes / 60 * wage;
    const cost = (materials + labor) * (1 + overheadPct / 100) + packaging;
    const wholesale = cost * 2, retail = wholesale * 2;
    const d = 1 - feePct / 100 - marginPct / 100;
    const price = d > 0 ? (cost + feeFixed) / d : NaN;
    const fees = price * feePct / 100 + feeFixed;
    return { labor, cost, wholesale, retail, price, fees, profit: price - fees - cost };
  },
  etsy(price, shipping, itemCost, shipCost, offsitePct, taxPct, txPct, procPct, procFixed, listing) {
    const sale = price + shipping;
    const tx = sale * txPct / 100;
    const proc = sale * (1 + taxPct / 100) * procPct / 100 + procFixed;
    const offsite = Math.min(sale * offsitePct / 100, 100);
    const fees = tx + proc + offsite + listing;
    const profit = sale - fees - itemCost - shipCost;
    return { sale, tx, proc, offsite, listing, fees, feePct: sale > 0 ? fees / sale * 100 : NaN,
             profit, margin: sale > 0 ? profit / sale * 100 : NaN };
  },
  etsyPriceFor(targetProfit, shipping, itemCost, shipCost, offsitePct, taxPct, txPct, procPct, procFixed, listing) {
    const v = (txPct + offsitePct + (1 + taxPct / 100) * procPct) / 100;
    if (v >= 1) return NaN;
    let sale = (targetProfit + itemCost + shipCost + procFixed + listing) / (1 - v);
    if (sale * offsitePct / 100 > 100) {
      const v2 = (txPct + (1 + taxPct / 100) * procPct) / 100;
      sale = (targetProfit + itemCost + shipCost + procFixed + listing + 100) / (1 - v2);
    }
    return sale - shipping;
  },
  window(windows, perWindow, screens, perScreen, tracks, perTrack, storyMult, minimum, hours, target) {
    const sub = (windows * perWindow + screens * perScreen + tracks * perTrack) * storyMult;
    const price = Math.max(sub, minimum);
    const hourly = hours > 0 ? price / hours : NaN;
    return { sub, price, minApplied: sub < minimum, hourly, ok: hourly >= target,
             perWindow: windows > 0 ? price / windows : NaN, minForTarget: target * hours };
  },
  landscape(sqft, depthIn, perYard, other, markupPct, manHours, rate, fees, minimum, wage) {
    const yards = sqft * depthIn / 324;
    const matCost = yards * perYard + other;
    const materials = matCost * (1 + markupPct / 100);
    const labor = manHours * rate;
    const sub = materials + labor + fees;
    const price = Math.max(sub, minimum);
    const gross = price - matCost - fees - manHours * wage;
    return { yards, matCost, materials, labor, sub, price, minApplied: sub < minimum, gross,
             margin: price > 0 ? gross / price * 100 : NaN, perSqft: sqft > 0 ? price / sqft : NaN };
  },
  paint(length, width, height, doors, windows, ceiling, coats, coverage, perGallon, speed, prepHours, wage, supplies, overheadPct, marginPct) {
    const walls = Math.max(2 * (length + width) * height - doors * 20 - windows * 15, 0);
    const area = walls + (ceiling ? length * width : 0);
    const gallons = coverage > 0 ? Math.ceil(area * coats / coverage - 1e-9) : NaN;
    const hours = speed > 0 ? area * coats / speed + prepHours : NaN;
    const labor = hours * wage;
    const cost = (gallons * perGallon + supplies + labor) * (1 + overheadPct / 100);
    const price = marginPct < 100 ? cost / (1 - marginPct / 100) : NaN;
    return { walls, area, gallons, hours, labor, cost, price, profit: price - cost, perSqft: area > 0 ? price / area : NaN };
  }
};
if (typeof module !== "undefined") module.exports = PT;
