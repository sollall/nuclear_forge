import { Building } from "./Building";
import type { StructureKind } from "./Building";
import { ItemInstance } from "../Item";
import type { World } from "../World";
import { CAPTURE_REACTIONS } from "../data";
import type { CaptureReaction } from "../types";

const REQUIRED_FLUX = 15;
const BASE_CONSUMPTION_MW = 15;

function craftTimeFor(crossSectionBarn: number): number {
  const t = 14 - 2 * Math.log10(crossSectionBarn + 1);
  return Math.min(14, Math.max(2, t));
}

export class IrradiationStation extends Building {
  readonly kind: StructureKind = "irradiationStation";
  readonly label = "中性子照射ステーション";
  selectedReactionId: string = CAPTURE_REACTIONS[0].id;
  progress = 0;
  fluxRatio = 0;
  operating = false;

  get reaction(): CaptureReaction {
    return CAPTURE_REACTIONS.find((r) => r.id === this.selectedReactionId) ?? CAPTURE_REACTIONS[0];
  }

  canAcceptInput(isotopeId: string): boolean {
    if (this.inputItems.length >= this.inputCapacity) return false;
    return isotopeId === this.reaction.input;
  }

  private countInput(isotopeId: string): number {
    return this.inputItems.filter((i) => i.isotopeId === isotopeId).length;
  }

  tick(world: World, dt: number): void {
    const reaction = this.reaction;
    const flux = world.fluxAt(this.x, this.y, reaction.neutronType);
    this.fluxRatio = Math.min(1, flux / REQUIRED_FLUX);
    const hasFuel = this.countInput(reaction.input) >= 1;
    this.operating = hasFuel && this.hasOutputRoom() && this.fluxRatio > 0;

    if (!this.operating) {
      this.powerRateMW = 0;
      return;
    }

    const craftTime = craftTimeFor(reaction.crossSectionBarn);
    this.progress += (dt * this.fluxRatio * this.throttle) / craftTime;
    this.powerRateMW = -BASE_CONSUMPTION_MW * this.throttle;

    if (this.progress >= 1) {
      this.progress -= 1;
      const idx = this.inputItems.findIndex((i) => i.isotopeId === reaction.input);
      if (idx >= 0) this.inputItems.splice(idx, 1);
      this.outputItems.push(new ItemInstance(reaction.output, world.time));
    }
  }
}
