import { Building } from "./Building";
import type { StructureKind } from "./Building";
import { ItemInstance } from "../Item";
import type { World } from "../World";
import { FUSION_REACTIONS } from "../data";
import type { FusionReaction } from "../types";

const POWER_SCALE = 3.2;

export class FusionReactor extends Building {
  readonly kind: StructureKind = "fusionReactor";
  readonly label = "融合炉";
  selectedRecipeId: string = FUSION_REACTIONS[0].id;
  /** 0-100: 高いほど反応が速いがロスも増える演出パラメータ */
  temperature = 50;
  density = 50;
  progress = 0;
  active = false;

  get recipe(): FusionReaction {
    return FUSION_REACTIONS.find((r) => r.id === this.selectedRecipeId) ?? FUSION_REACTIONS[0];
  }

  get isEndothermic(): boolean {
    return this.recipe.energyMeV < 0;
  }

  private countInput(isotopeId: string): number {
    return this.inputItems.filter((i) => i.isotopeId === isotopeId).length;
  }

  private consumeInput(isotopeId: string, count: number): void {
    let remaining = count;
    this.inputItems = this.inputItems.filter((item) => {
      if (remaining > 0 && item.isotopeId === isotopeId) {
        remaining--;
        return false;
      }
      return true;
    });
  }

  canAcceptInput(isotopeId: string): boolean {
    if (this.inputItems.length >= this.inputCapacity) return false;
    return this.recipe.inputs.some((i) => i.isotope === isotopeId);
  }

  tick(world: World, dt: number): void {
    const recipe = this.recipe;
    const hasFuel = recipe.inputs.every((i) => this.countInput(i.isotope) >= i.count);
    this.active = hasFuel && this.hasOutputRoom();

    if (!this.active) {
      this.powerRateMW = 0;
      return;
    }

    const speedMult = 0.5 + (this.temperature / 100) * 1.5;
    const resonance = recipe.resonanceBonus ? 1.4 : 1;
    this.progress += (dt * speedMult * resonance) / recipe.craftTimeSeconds;
    this.powerRateMW = (recipe.energyMeV * POWER_SCALE) / recipe.craftTimeSeconds;

    if (this.progress >= 1) {
      this.progress -= 1;
      for (const input of recipe.inputs) {
        this.consumeInput(input.isotope, input.count);
      }
      this.outputItems.push(new ItemInstance(recipe.output, world.time));
    }
  }
}
