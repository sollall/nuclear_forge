import { Building } from "./Building";
import type { StructureKind } from "./Building";
import { ItemInstance } from "../Item";
import type { World } from "../World";

export type MinerResource = "H-1" | "D-2" | "Pt-196" | "Hg-ore" | "Pb-208";

const HG_ORE_CYCLE = ["Hg-196", "Hg-198"];

export class Miner extends Building {
  readonly kind: StructureKind = "miner";
  readonly label = "採掘機";
  resource: MinerResource = "H-1";
  cycleSeconds = 1.2;
  private timer = 0;
  private hgCycleIndex = 0;

  constructor(x: number, y: number) {
    super(x, y);
    this.outputCapacity = 4;
  }

  tick(world: World, dt: number): void {
    this.powerRateMW = 0;
    if (!this.hasOutputRoom()) return;
    this.timer += dt;
    if (this.timer < this.cycleSeconds) return;
    this.timer -= this.cycleSeconds;

    let isotopeId: string;
    if (this.resource === "Hg-ore") {
      isotopeId = HG_ORE_CYCLE[this.hgCycleIndex % HG_ORE_CYCLE.length];
      this.hgCycleIndex++;
    } else {
      isotopeId = this.resource;
    }
    this.outputItems.push(new ItemInstance(isotopeId, world.time));
  }
}
