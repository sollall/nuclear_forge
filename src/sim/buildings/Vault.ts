import { Building } from "./Building";
import type { StructureKind } from "./Building";
import type { World } from "../World";

export class Vault extends Building {
  readonly kind: StructureKind = "vault";
  readonly label = "貯蔵庫";
  collected = new Map<string, number>();

  constructor(x: number, y: number) {
    super(x, y);
    this.inputCapacity = 999;
  }

  canAcceptInput(): boolean {
    return true;
  }

  tick(world: World, _dt: number): void {
    for (const item of this.inputItems) {
      this.collected.set(item.isotopeId, (this.collected.get(item.isotopeId) ?? 0) + 1);
      if (item.isotopeId === "Au-197") {
        world.totalGoldBanked++;
      }
    }
    this.inputItems.length = 0;
  }
}
