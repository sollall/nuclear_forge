export type IsotopeCategory =
  | "fuel"
  | "light"
  | "medium"
  | "heavy"
  | "ore"
  | "gold"
  | "waste";

export interface IsotopeDef {
  id: string;
  symbol: string;
  massNumber: number;
  atomicNumber: number;
  name: string;
  stable: boolean;
  category: IsotopeCategory;
  color: string;
  halfLifeSeconds?: number;
  decayMode?: string;
  decayProduct?: string;
}

export interface FusionReaction {
  id: string;
  inputs: { isotope: string; count: number }[];
  output: string;
  energyMeV: number;
  craftTimeSeconds: number;
  resonanceBonus?: boolean;
}

export type NeutronType = "thermal" | "fast" | "any";

export interface CaptureReaction {
  id: string;
  input: string;
  neutronType: NeutronType;
  output: string;
  crossSectionBarn: number;
  route: string;
  mode: "capture" | "n2n";
}

export interface SpecialReaction {
  id: string;
  input: string;
  output: string;
  powerCostMW: number;
  mode: "collision";
  route: string;
}

export type Direction = "N" | "E" | "S" | "W";

export const DIRECTION_VECTORS: Record<Direction, { dx: number; dy: number }> = {
  N: { dx: 0, dy: -1 },
  E: { dx: 1, dy: 0 },
  S: { dx: 0, dy: 1 },
  W: { dx: -1, dy: 0 },
};

export const ALL_DIRECTIONS: Direction[] = ["N", "E", "S", "W"];

export function oppositeDirection(dir: Direction): Direction {
  return { N: "S", S: "N", E: "W", W: "E" }[dir] as Direction;
}

export function rotateDirectionCW(dir: Direction): Direction {
  const order: Direction[] = ["N", "E", "S", "W"];
  return order[(order.indexOf(dir) + 1) % 4];
}

export function directionAngleRad(dir: Direction): number {
  return { N: -Math.PI / 2, E: 0, S: Math.PI / 2, W: Math.PI }[dir];
}

export function directionFromDelta(dx: number, dy: number): Direction | null {
  if (dx === 0 && dy === 0) return null;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? "E" : "W";
  return dy > 0 ? "S" : "N";
}
