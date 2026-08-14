import { Grid } from "./Grid";
import { Building } from "./buildings/Building";
import type { Structure } from "./buildings/Building";
import { Belt } from "./buildings/Belt";
import { Splitter } from "./buildings/Splitter";
import { NeutronSource } from "./buildings/NeutronSource";
import { DIRECTION_VECTORS, ALL_DIRECTIONS } from "./types";
import type { Direction, NeutronType } from "./types";
import type { ItemInstance } from "./Item";

const POWER_HISTORY_LENGTH = 180;

function isBelt(s: Structure): s is Belt {
  return s.kind === "belt" || s.kind === "fastBelt";
}

export class World {
  readonly grid: Grid;
  time = 0;
  totalGoldBanked = 0;
  decayLossCount = 0;
  discovered = new Set<string>();

  powerProduction = 0;
  powerConsumption = 0;
  powerEfficiency = 1;
  powerHistory: number[] = [];

  constructor(width: number, height: number) {
    this.grid = new Grid(width, height);
  }

  place(structure: Structure): boolean {
    if (!this.grid.isEmpty(structure.x, structure.y)) return false;
    this.grid.set(structure.x, structure.y, structure);
    return true;
  }

  remove(x: number, y: number): void {
    this.grid.set(x, y, undefined);
  }

  fluxAt(x: number, y: number, neutronType: NeutronType): number {
    let total = 0;
    for (const s of this.grid.all()) {
      if (!(s instanceof NeutronSource)) continue;
      if (neutronType !== "any" && s.profile.neutronType !== neutronType) continue;
      const dist = Math.abs(s.x - x) + Math.abs(s.y - y);
      total += s.fluxAt(dist);
    }
    return total;
  }

  hasNearbyAccelerator(x: number, y: number): boolean {
    for (const s of this.grid.all()) {
      if (!(s instanceof NeutronSource)) continue;
      if (s.sourceType !== "accelerator") continue;
      if (!s.active) continue;
      const dist = Math.abs(s.x - x) + Math.abs(s.y - y);
      if (dist <= 1) return true;
    }
    return false;
  }

  private applyThrottle(): void {
    for (const s of this.grid.all()) {
      if (s instanceof Building) {
        s.throttle = this.powerEfficiency;
      }
    }
  }

  private advanceBelts(dt: number): void {
    for (const s of this.grid.all()) {
      if (!isBelt(s) || !s.item) continue;
      s.progress += dt / s.tileTraversalSeconds;
      if (s.progress < 1) continue;

      const vec = DIRECTION_VECTORS[s.direction];
      const target = this.grid.get(s.x + vec.dx, s.y + vec.dy);
      if (!target) {
        s.progress = 1;
        continue;
      }
      if (isBelt(target)) {
        if (target.canAcceptItem()) {
          target.placeItem(s.item);
          s.item = null;
          s.progress = 0;
        } else {
          s.progress = 1;
        }
      } else if (target instanceof Building) {
        if (target.canAcceptInput(s.item.isotopeId)) {
          target.receiveInput(s.item);
          s.item = null;
          s.progress = 0;
        } else {
          s.progress = 1;
        }
      } else {
        s.progress = 1;
      }
    }
  }

  private dispatchOutputs(): void {
    for (const s of this.grid.all()) {
      if (!(s instanceof Building)) continue;

      if (s instanceof Splitter) {
        this.tryDispatchTo(s.x, s.y, s.matchDirection, s.matchQueue);
        this.tryDispatchTo(s.x, s.y, s.defaultDirection, s.defaultQueue);
        continue;
      }

      for (const dir of ALL_DIRECTIONS) {
        if (s.outputItems.length === 0) break;
        const vec = DIRECTION_VECTORS[dir];
        const neighbor = this.grid.get(s.x + vec.dx, s.y + vec.dy);
        if (neighbor && isBelt(neighbor) && neighbor.direction === dir && neighbor.canAcceptItem()) {
          neighbor.placeItem(s.outputItems.shift()!);
        }
      }
    }
  }

  private tryDispatchTo(x: number, y: number, dir: Direction, queue: ItemInstance[]): void {
    if (queue.length === 0) return;
    const vec = DIRECTION_VECTORS[dir];
    const neighbor = this.grid.get(x + vec.dx, y + vec.dy);
    if (neighbor && isBelt(neighbor) && neighbor.direction === dir && neighbor.canAcceptItem()) {
      neighbor.placeItem(queue.shift()!);
    }
  }

  private decayAndDiscover(): void {
    for (const s of this.grid.all()) {
      if (isBelt(s)) {
        if (s.item) this.processItem(s.item);
        continue;
      }
      if (s instanceof Splitter) {
        for (const it of s.matchQueue) this.processItem(it);
        for (const it of s.defaultQueue) this.processItem(it);
        continue;
      }
      if (s instanceof Building) {
        for (const it of s.inputItems) this.processItem(it);
        for (const it of s.outputItems) this.processItem(it);
      }
    }
  }

  private processItem(item: ItemInstance): void {
    this.discovered.add(item.isotopeId);
    const wasGold = item.isotopeId === "Au-197";
    if (item.tickDecay(this.time)) {
      this.discovered.add(item.isotopeId);
      if (wasGold) this.decayLossCount++;
    }
  }

  private settlePower(): void {
    let production = 0;
    let consumption = 0;
    for (const s of this.grid.all()) {
      if (!(s instanceof Building)) continue;
      if (s.powerRateMW > 0) production += s.powerRateMW;
      else consumption += -s.powerRateMW;
    }
    this.powerProduction = production;
    this.powerConsumption = consumption;
    this.powerEfficiency = consumption > 0 ? Math.min(1, production / consumption) : 1;
    this.powerHistory.push(production - consumption);
    if (this.powerHistory.length > POWER_HISTORY_LENGTH) this.powerHistory.shift();
  }

  tick(dt: number): void {
    this.time += dt;
    this.applyThrottle();

    for (const s of this.grid.all()) {
      if (s instanceof Building) s.tick(this, dt);
    }

    this.advanceBelts(dt);
    this.dispatchOutputs();
    this.decayAndDiscover();
    this.settlePower();
  }
}
