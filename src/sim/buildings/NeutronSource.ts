import { Building } from "./Building";
import type { StructureKind } from "./Building";
import type { World } from "../World";
import type { NeutronType } from "../types";

export type NeutronSourceType = "fission" | "blanket" | "accelerator";

interface SourceProfile {
  neutronType: NeutronType;
  radius: number;
  baseOutput: number;
  consumptionMW: number;
}

export const NEUTRON_SOURCE_PROFILES: Record<NeutronSourceType, SourceProfile> = {
  fission: { neutronType: "thermal", radius: 3, baseOutput: 40, consumptionMW: 25 },
  blanket: { neutronType: "fast", radius: 3, baseOutput: 90, consumptionMW: 70 },
  accelerator: { neutronType: "fast", radius: 1, baseOutput: 0, consumptionMW: 600 },
};

export class NeutronSource extends Building {
  readonly kind: StructureKind = "neutronSource";
  readonly label = "中性子源プラント";
  sourceType: NeutronSourceType = "fission";
  active = true;

  get profile(): SourceProfile {
    return NEUTRON_SOURCE_PROFILES[this.sourceType];
  }

  fluxAt(distance: number): number {
    const p = this.profile;
    if (distance > p.radius) return 0;
    return (p.baseOutput * this.throttle) / (1 + distance);
  }

  tick(_world: World, _dt: number): void {
    const p = this.profile;
    this.active = this.throttle > 0.01;
    this.powerRateMW = this.active ? -p.consumptionMW * this.throttle : 0;
  }
}
