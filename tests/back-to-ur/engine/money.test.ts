import { describe, expect, it } from "vitest";
import {
  GRAINS_PER_SHEKEL,
  SHEKELS_PER_MINA,
  SILA_PER_GUR,
  SILA_PER_BAN,
  mulDivFloor,
  mulDivCeil,
  shekels,
  minas,
  silverBulkMilli,
  lotBulkMilli,
  TABLET_BULK_MILLI,
  assertGrains,
  percentOf,
  standingBand,
  needLevel,
} from "../../../src/back-to-ur/engine/money.ts";

describe("engine/money: exact integer money and measures (§1, §6)", () => {
  it("defines the units", () => {
    expect(GRAINS_PER_SHEKEL).toBe(180);
    expect(SHEKELS_PER_MINA).toBe(60);
    expect(SILA_PER_GUR).toBe(300);
    expect(SILA_PER_BAN).toBe(10);
    expect(shekels(30)).toBe(5400);
    expect(minas(1)).toBe(10800);
  });

  it("multiplies first and divides once, with explicit rounding", () => {
    // §8.1 worked example: barley in month VIII, buying 300 sila at h = 0:
    // ceil(qty × base × seasonal × drift × (1000 + 50) / (price_qty × 1000^3)).
    expect(mulDivCeil(300 * 180 * 660 * 1000 * 1050, 1, 300 * 1000 * 1000 * 1000)).toBe(125);
    expect(mulDivFloor(300 * 180 * 660 * 1000 * 950, 1, 300 * 1000 * 1000 * 1000)).toBe(112);
    expect(mulDivFloor(7, 3, 2)).toBe(10);
    expect(mulDivCeil(7, 3, 2)).toBe(11);
    expect(mulDivFloor(6, 2, 3)).toBe(4);
    expect(mulDivCeil(6, 2, 3)).toBe(4);
  });

  it("refuses unsafe or fractional intermediate values", () => {
    expect(() => mulDivFloor(2 ** 40, 2 ** 20, 3)).toThrow();
    expect(() => mulDivFloor(1.5, 2, 3)).toThrow();
    expect(() => mulDivFloor(1, 2, 0)).toThrow();
    expect(() => assertGrains(-1)).toThrow();
    expect(() => assertGrains(0.5)).toThrow();
    expect(assertGrains(0)).toBe(0);
  });

  it("computes interest as floor(principal / 5) and floor(principal / 3) (§9.1)", () => {
    expect(percentOf(1800, 20)).toBe(360);
    expect(1800 + percentOf(1800, 20)).toBe(2160);
    expect(mulDivFloor(300, 1, 3)).toBe(100);
  });

  it("weighs silver at ceil(grains × 100 / 10800) milli-bulk and tablets at 100 (§6)", () => {
    expect(silverBulkMilli(10800)).toBe(100);
    expect(silverBulkMilli(5760)).toBe(54);
    expect(silverBulkMilli(1)).toBe(1);
    expect(silverBulkMilli(0)).toBe(0);
    expect(TABLET_BULK_MILLI).toBe(100);
    expect(lotBulkMilli(10, 100)).toBe(1000);
    expect(lotBulkMilli(300, 200)).toBe(60000);
  });

  it("maps standing scores to bands (§12.1)", () => {
    expect(standingBand(-100)).toBe("shunned");
    expect(standingBand(-50)).toBe("shunned");
    expect(standingBand(-49)).toBe("suspect");
    expect(standingBand(-20)).toBe("suspect");
    expect(standingBand(-19)).toBe("unknown");
    expect(standingBand(19)).toBe("unknown");
    expect(standingBand(20)).toBe("known");
    expect(standingBand(49)).toBe("known");
    expect(standingBand(50)).toBe("trusted");
  });

  it("maps needs to drawn levels 0-3 (§7.1)", () => {
    expect(needLevel(100)).toBe(0);
    expect(needLevel(60)).toBe(0);
    expect(needLevel(59)).toBe(1);
    expect(needLevel(35)).toBe(1);
    expect(needLevel(34)).toBe(2);
    expect(needLevel(15)).toBe(2);
    expect(needLevel(14)).toBe(3);
    expect(needLevel(0)).toBe(3);
  });
});
