/**
 * Area unit conversion for saved lands (FR-19.1).
 *
 * Local units:
 *   1 acre      = 100 decimal (শতাংশ)
 *   1 bigha     = ~33 decimal, but this varies by region (decision D-20),
 *                 so the decimal-per-bigha value is a parameter, not a constant.
 *   1 hectare   = 2.471053814671653 acres
 *
 * Everything is stored in acres; the display unit is a presentation choice.
 */

export type AreaUnit = "acre" | "decimal" | "bigha" | "hectare";

export const DECIMALS_PER_ACRE = 100;
export const DEFAULT_DECIMALS_PER_BIGHA = 33;
export const ACRES_PER_HECTARE = 2.471053814671653;

export type AreaUnitInfo = {
  id: AreaUnit;
  /** Quantity label, e.g. "acres" */
  label: string;
  /** Bengali name where it exists */
  local?: string;
};

export const AREA_UNITS: AreaUnitInfo[] = [
  { id: "acre", label: "acres" },
  { id: "decimal", label: "decimal", local: "শতাংশ" },
  { id: "bigha", label: "bigha" },
  { id: "hectare", label: "hectares" },
];

export function isAreaUnit(value: unknown): value is AreaUnit {
  return AREA_UNITS.some((unit) => unit.id === value);
}

export function areaUnitLabel(unit: AreaUnit): string {
  return AREA_UNITS.find((entry) => entry.id === unit)?.label ?? unit;
}

/** True for a finite, positive area value (FR-19.9 validation). */
export function isValidArea(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function assertPositive(value: number, what: string) {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${what} must be a positive number`);
  }
}

function assertBigha(decimalsPerBigha: number) {
  if (!Number.isFinite(decimalsPerBigha) || decimalsPerBigha <= 0) {
    throw new RangeError("decimal-per-bigha must be a positive number");
  }
}

/** Convert an entered quantity in `unit` into acres. */
export function toAcres(
  value: number,
  unit: AreaUnit,
  decimalsPerBigha: number = DEFAULT_DECIMALS_PER_BIGHA,
): number {
  assertPositive(value, "Area");
  switch (unit) {
    case "acre":
      return value;
    case "decimal":
      return value / DECIMALS_PER_ACRE;
    case "bigha":
      assertBigha(decimalsPerBigha);
      return (value * decimalsPerBigha) / DECIMALS_PER_ACRE;
    case "hectare":
      return value * ACRES_PER_HECTARE;
    default:
      throw new TypeError(`Unknown area unit: ${String(unit)}`);
  }
}

/** Convert stored acres into the user's preferred unit. */
export function fromAcres(
  acres: number,
  unit: AreaUnit,
  decimalsPerBigha: number = DEFAULT_DECIMALS_PER_BIGHA,
): number {
  assertPositive(acres, "Area");
  switch (unit) {
    case "acre":
      return acres;
    case "decimal":
      return acres * DECIMALS_PER_ACRE;
    case "bigha":
      assertBigha(decimalsPerBigha);
      return (acres * DECIMALS_PER_ACRE) / decimalsPerBigha;
    case "hectare":
      return acres / ACRES_PER_HECTARE;
    default:
      throw new TypeError(`Unknown area unit: ${String(unit)}`);
  }
}

function trimNumber(value: number, maxFractionDigits: number): string {
  const rounded = Number(value.toFixed(maxFractionDigits));
  return String(rounded);
}

/** "0.5 acres" / "50 decimal" / "1.52 bigha" */
export function formatArea(
  acres: number,
  unit: AreaUnit = "acre",
  decimalsPerBigha: number = DEFAULT_DECIMALS_PER_BIGHA,
): string {
  if (!Number.isFinite(acres) || acres < 0) return "—";
  if (acres === 0) return `0 ${areaUnitLabel(unit)}`;
  const value = fromAcres(acres, unit, decimalsPerBigha);
  return `${trimNumber(value, 2)} ${areaUnitLabel(unit)}`;
}
