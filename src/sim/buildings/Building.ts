import type { ItemInstance } from "../Item";
import type { World } from "../World";

export type StructureKind =
  | "belt"
  | "fastBelt"
  | "miner"
  | "vault"
  | "fusionReactor"
  | "neutronSource"
  | "irradiationStation"
  | "collisionStation"
  | "splitter"
  | "buffer";

export interface Structure {
  readonly id: number;
  readonly kind: StructureKind;
  x: number;
  y: number;
}

let nextStructureId = 1;
export function allocStructureId(): number {
  return nextStructureId++;
}

export abstract class Building implements Structure {
  readonly id: number;
  abstract readonly kind: StructureKind;
  abstract readonly label: string;
  x: number;
  y: number;

  inputItems: ItemInstance[] = [];
  outputItems: ItemInstance[] = [];
  inputCapacity = 4;
  outputCapacity = 4;

  /** 表示用の現在の電力レート(MW)。+は発電、-は消費 */
  powerRateMW = 0;
  /** 電力不足によるスロットル係数(0〜1) */
  throttle = 1;

  constructor(x: number, y: number) {
    this.id = allocStructureId();
    this.x = x;
    this.y = y;
  }

  canAcceptInput(_isotopeId: string): boolean {
    return this.inputItems.length < this.inputCapacity;
  }

  receiveInput(item: ItemInstance): void {
    this.inputItems.push(item);
  }

  hasOutputRoom(): boolean {
    return this.outputItems.length < this.outputCapacity;
  }

  tick(_world: World, _dt: number): void {
    // サブクラスで実装
  }
}
