import { Building } from "./Building";
import type { StructureKind } from "./Building";
import type { World } from "../World";

/** 崩壊バッファ:長命同位体を安全に「寝かせて」おける中継貯蔵庫 */
export class Buffer extends Building {
  readonly kind: StructureKind = "buffer";
  readonly label = "崩壊バッファ";

  constructor(x: number, y: number) {
    super(x, y);
    this.inputCapacity = 12;
    this.outputCapacity = 12;
  }

  canAcceptInput(): boolean {
    return this.inputItems.length < this.inputCapacity;
  }

  tick(_world: World, _dt: number): void {
    while (this.inputItems.length > 0 && this.outputItems.length < this.outputCapacity) {
      this.outputItems.push(this.inputItems.shift()!);
    }
  }
}
