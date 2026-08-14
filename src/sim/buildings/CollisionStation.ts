import { Building } from "./Building";
import type { StructureKind } from "./Building";
import { ItemInstance } from "../Item";
import type { World } from "../World";
import { SPECIAL_REACTIONS } from "../data";

const CRAFT_TIME_SECONDS = 4;

export class CollisionStation extends Building {
  readonly kind: StructureKind = "collisionStation";
  readonly label = "衝突ステーション";
  progress = 0;
  operating = false;
  reaction = SPECIAL_REACTIONS[0];

  canAcceptInput(isotopeId: string): boolean {
    if (this.inputItems.length >= this.inputCapacity) return false;
    return isotopeId === this.reaction.input;
  }

  private countInput(isotopeId: string): number {
    return this.inputItems.filter((i) => i.isotopeId === isotopeId).length;
  }

  tick(world: World, dt: number): void {
    const hasFuel = this.countInput(this.reaction.input) >= 1;
    const hasBeam = world.hasNearbyAccelerator(this.x, this.y);
    this.operating = hasFuel && hasBeam && this.hasOutputRoom();

    if (!this.operating) {
      this.powerRateMW = 0;
      return;
    }

    this.progress += (dt * this.throttle) / CRAFT_TIME_SECONDS;
    this.powerRateMW = -this.reaction.powerCostMW * this.throttle;

    if (this.progress >= 1) {
      this.progress -= 1;
      const idx = this.inputItems.findIndex((i) => i.isotopeId === this.reaction.input);
      if (idx >= 0) this.inputItems.splice(idx, 1);
      this.outputItems.push(new ItemInstance(this.reaction.output, world.time));
    }
  }
}
