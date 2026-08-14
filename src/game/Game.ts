import { Application, Container, Graphics, Text } from "pixi.js";
import { World } from "../sim/World";
import type { Structure } from "../sim/buildings/Building";
import { Building } from "../sim/buildings/Building";
import { Belt } from "../sim/buildings/Belt";
import { Miner } from "../sim/buildings/Miner";
import { Vault } from "../sim/buildings/Vault";
import { FusionReactor } from "../sim/buildings/FusionReactor";
import { NeutronSource } from "../sim/buildings/NeutronSource";
import { IrradiationStation } from "../sim/buildings/IrradiationStation";
import { CollisionStation } from "../sim/buildings/CollisionStation";
import { Splitter } from "../sim/buildings/Splitter";
import { Buffer as DecayBuffer } from "../sim/buildings/Buffer";
import type { ItemInstance } from "../sim/Item";
import type { Direction } from "../sim/types";
import { directionAngleRad, directionFromDelta, rotateDirectionCW } from "../sim/types";
import { PALETTE, BUILDING_COLORS } from "../render/colors";

export const TILE = 48;
export const GRID_WIDTH = 44;
export const GRID_HEIGHT = 30;

export type ToolId =
  | "select"
  | "erase"
  | "belt"
  | "fastBelt"
  | "miner"
  | "fusionReactor"
  | "neutronSource"
  | "irradiationStation"
  | "buffer"
  | "splitter"
  | "collisionStation"
  | "vault";

function isBelt(s: Structure): s is Belt {
  return s.kind === "belt" || s.kind === "fastBelt";
}

interface StructureVisual {
  root: Container;
  base: Graphics;
  bar?: Graphics;
  label?: Text;
  ring?: Graphics;
}

interface ItemVisual {
  root: Container;
  dot: Graphics;
  ring: Graphics;
  label: Text;
}

export class Game {
  readonly app: Application;
  readonly world: World;
  readonly camera: Container;
  private readonly structureLayer: Container;
  private readonly itemLayer: Container;
  private readonly overlayLayer: Container;
  private readonly structureVisuals = new Map<number, StructureVisual>();
  private readonly itemVisuals = new Map<number, ItemVisual>();

  tool: ToolId = "select";
  beltDirection: Direction = "E";
  selected: Structure | null = null;
  onSelectionChange: ((s: Structure | null) => void) | null = null;
  onTick: (() => void) | null = null;
  paused = false;

  private accumulator = 0;
  private readonly fixedDt = 1 / 60;
  private panning = false;
  private spaceDown = false;
  private lastPointer = { x: 0, y: 0 };
  private dragPlacing = false;
  private lastDragCell: { x: number; y: number } | null = null;
  private hoverCell: { x: number; y: number } | null = null;
  private hoverGfx: Graphics;

  private constructor(app: Application, canvasHost: HTMLElement) {
    this.app = app;
    this.world = new World(GRID_WIDTH, GRID_HEIGHT);

    this.camera = new Container();
    this.app.stage.addChild(this.camera);

    const bg = new Graphics()
      .rect(0, 0, GRID_WIDTH * TILE, GRID_HEIGHT * TILE)
      .fill({ color: PALETTE.bg });
    this.camera.addChild(bg);

    const gridGfx = new Graphics();
    for (let x = 0; x <= GRID_WIDTH; x++) {
      gridGfx.moveTo(x * TILE, 0).lineTo(x * TILE, GRID_HEIGHT * TILE);
    }
    for (let y = 0; y <= GRID_HEIGHT; y++) {
      gridGfx.moveTo(0, y * TILE).lineTo(GRID_WIDTH * TILE, y * TILE);
    }
    gridGfx.stroke({ width: 1, color: PALETTE.grid, alpha: 0.6 });
    this.camera.addChild(gridGfx);

    this.structureLayer = new Container();
    this.itemLayer = new Container();
    this.overlayLayer = new Container();
    this.camera.addChild(this.structureLayer);
    this.camera.addChild(this.itemLayer);
    this.camera.addChild(this.overlayLayer);

    this.hoverGfx = new Graphics();
    this.overlayLayer.addChild(this.hoverGfx);

    this.centerCamera(canvasHost);
    this.setupInput(canvasHost);
    this.seedStarterLayout();

    this.app.ticker.add(() => this.frame());
  }

  static async create(host: HTMLElement): Promise<Game> {
    const app = new Application();
    await app.init({
      background: PALETTE.bg,
      resizeTo: host,
      antialias: true,
    });
    host.appendChild(app.canvas);
    return new Game(app, host);
  }

  private centerCamera(host: HTMLElement): void {
    const w = host.clientWidth || 1200;
    const h = host.clientHeight || 800;
    this.camera.x = (w - GRID_WIDTH * TILE) / 2;
    this.camera.y = (h - GRID_HEIGHT * TILE) / 2;
  }

  private seedStarterLayout(): void {
    const originX = Math.floor(GRID_WIDTH / 2) - 3;
    const originY = Math.floor(GRID_HEIGHT / 2);
    const miner = new Miner(originX, originY);
    miner.resource = "H-1";
    this.world.place(miner);
    this.world.place(new Belt(originX + 1, originY, "E"));
    const reactor = new FusionReactor(originX + 2, originY);
    this.world.place(reactor);
    this.world.place(new Belt(originX + 3, originY, "E"));
    this.world.place(new Vault(originX + 4, originY));
  }

  // ---------- input ----------

  private screenToGrid(clientX: number, clientY: number): { x: number; y: number } | null {
    const rect = this.app.canvas.getBoundingClientRect();
    const localX = (clientX - rect.left - this.camera.x) / this.camera.scale.x;
    const localY = (clientY - rect.top - this.camera.y) / this.camera.scale.y;
    const gx = Math.floor(localX / TILE);
    const gy = Math.floor(localY / TILE);
    if (gx < 0 || gy < 0 || gx >= GRID_WIDTH || gy >= GRID_HEIGHT) return null;
    return { x: gx, y: gy };
  }

  private setupInput(host: HTMLElement): void {
    const canvas = this.app.canvas as HTMLCanvasElement;
    canvas.style.touchAction = "none";

    window.addEventListener("keydown", (e) => {
      if (e.code === "Space") this.spaceDown = true;
      if (e.key === "r" || e.key === "R") this.beltDirection = rotateDirectionCW(this.beltDirection);
      if (e.key === "Escape") this.setTool("select");
    });
    window.addEventListener("keyup", (e) => {
      if (e.code === "Space") this.spaceDown = false;
    });

    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const worldX = (px - this.camera.x) / this.camera.scale.x;
      const worldY = (py - this.camera.y) / this.camera.scale.y;
      const factor = e.deltaY > 0 ? 0.9 : 1.1;
      const newScale = Math.min(2.2, Math.max(0.45, this.camera.scale.x * factor));
      this.camera.scale.set(newScale);
      this.camera.x = px - worldX * newScale;
      this.camera.y = py - worldY * newScale;
    }, { passive: false });

    canvas.addEventListener("pointerdown", (e) => {
      if (e.button === 1 || (e.button === 0 && this.spaceDown)) {
        this.panning = true;
        this.lastPointer = { x: e.clientX, y: e.clientY };
        return;
      }
      if (e.button === 2) return;
      const cell = this.screenToGrid(e.clientX, e.clientY);
      if (!cell) return;
      if (this.tool === "belt" || this.tool === "fastBelt") {
        this.dragPlacing = true;
        this.lastDragCell = cell;
        this.placeBelt(cell.x, cell.y, this.beltDirection);
      } else {
        this.applyTool(cell.x, cell.y);
      }
    });

    canvas.addEventListener("contextmenu", (e) => e.preventDefault());

    window.addEventListener("pointermove", (e) => {
      if (this.panning) {
        this.camera.x += e.clientX - this.lastPointer.x;
        this.camera.y += e.clientY - this.lastPointer.y;
        this.lastPointer = { x: e.clientX, y: e.clientY };
        return;
      }
      const cell = this.screenToGrid(e.clientX, e.clientY);
      this.hoverCell = cell;
      if (this.dragPlacing && cell && this.lastDragCell) {
        if (cell.x !== this.lastDragCell.x || cell.y !== this.lastDragCell.y) {
          const dir = directionFromDelta(cell.x - this.lastDragCell.x, cell.y - this.lastDragCell.y);
          if (dir) {
            this.beltDirection = dir;
            this.placeBelt(cell.x, cell.y, dir);
            this.lastDragCell = cell;
          }
        }
      }
    });

    window.addEventListener("pointerup", () => {
      this.panning = false;
      this.dragPlacing = false;
      this.lastDragCell = null;
    });

    new ResizeObserver(() => {
      // resizeTo handles canvas size; keep camera roughly centered on first layout
    }).observe(host);
  }

  private placeBelt(x: number, y: number, dir: Direction): void {
    const existing = this.world.grid.get(x, y);
    if (existing && isBelt(existing)) {
      existing.direction = dir;
      return;
    }
    if (existing) return;
    const fast = this.tool === "fastBelt";
    this.world.place(new Belt(x, y, dir, fast));
  }

  setTool(tool: ToolId): void {
    this.tool = tool;
  }

  private applyTool(x: number, y: number): void {
    if (this.tool === "select") {
      this.select(this.world.grid.get(x, y) ?? null);
      return;
    }
    if (this.tool === "erase") {
      const s = this.world.grid.get(x, y);
      if (s && this.selected && s.id === this.selected.id) this.select(null);
      this.world.remove(x, y);
      return;
    }
    if (!this.world.grid.isEmpty(x, y)) {
      this.select(this.world.grid.get(x, y) ?? null);
      return;
    }
    let structure: Structure | null = null;
    switch (this.tool) {
      case "miner":
        structure = new Miner(x, y);
        break;
      case "vault":
        structure = new Vault(x, y);
        break;
      case "fusionReactor":
        structure = new FusionReactor(x, y);
        break;
      case "neutronSource":
        structure = new NeutronSource(x, y);
        break;
      case "irradiationStation":
        structure = new IrradiationStation(x, y);
        break;
      case "buffer":
        structure = new DecayBuffer(x, y);
        break;
      case "splitter":
        structure = new Splitter(x, y);
        break;
      case "collisionStation":
        structure = new CollisionStation(x, y);
        break;
    }
    if (structure) {
      this.world.place(structure);
      this.select(structure);
    }
  }

  select(structure: Structure | null): void {
    this.selected = structure;
    this.onSelectionChange?.(structure);
  }

  // ---------- simulation + render loop ----------

  private frame(): void {
    const deltaSeconds = Math.min(0.25, this.app.ticker.deltaMS / 1000);
    if (!this.paused) {
      this.accumulator += deltaSeconds;
      let steps = 0;
      while (this.accumulator >= this.fixedDt && steps < 5) {
        this.world.tick(this.fixedDt);
        this.accumulator -= this.fixedDt;
        steps++;
      }
    }
    this.syncStructures();
    this.syncItems();
    this.drawHover();
    this.onTick?.();
  }

  private drawHover(): void {
    this.hoverGfx.clear();
    if (!this.hoverCell || this.tool === "select") return;
    const { x, y } = this.hoverCell;
    this.hoverGfx
      .rect(x * TILE + 2, y * TILE + 2, TILE - 4, TILE - 4)
      .stroke({ width: 2, color: this.tool === "erase" ? PALETTE.danger : PALETTE.flux, alpha: 0.85 });
  }

  private syncStructures(): void {
    const alive = new Set<number>();
    for (const s of this.world.grid.all()) {
      alive.add(s.id);
      let visual = this.structureVisuals.get(s.id);
      if (!visual) {
        visual = this.createStructureVisual(s);
        this.structureVisuals.set(s.id, visual);
        this.structureLayer.addChild(visual.root);
      }
      this.updateStructureVisual(visual, s);
    }
    for (const [id, visual] of this.structureVisuals) {
      if (!alive.has(id)) {
        visual.root.destroy({ children: true });
        this.structureVisuals.delete(id);
      }
    }
  }

  private createStructureVisual(s: Structure): StructureVisual {
    const root = new Container();
    root.x = (s.x + 0.5) * TILE;
    root.y = (s.y + 0.5) * TILE;

    if (isBelt(s)) {
      const base = new Graphics();
      root.addChild(base);
      return { root, base };
    }

    const base = new Graphics();
    root.addChild(base);
    const bar = new Graphics();
    root.addChild(bar);
    const ring = new Graphics();
    root.addChild(ring);
    const label = new Text({
      text: (s as Building).label,
      style: { fontFamily: "sans-serif", fontSize: 10, fill: PALETTE.text, align: "center" },
    });
    label.anchor.set(0.5);
    label.y = TILE * 0.32;
    root.addChild(label);
    return { root, base, bar, ring, label };
  }

  private updateStructureVisual(visual: StructureVisual, s: Structure): void {
    if (isBelt(s)) {
      visual.base.clear();
      const color = s.item ? PALETTE.beltFast : s.isFast ? PALETTE.beltFast : PALETTE.belt;
      visual.base
        .rect(-TILE / 2 + 3, -TILE / 2 + 3, TILE - 6, TILE - 6)
        .fill({ color: PALETTE.belt2 })
        .stroke({ width: 1, color: PALETTE.gridStrong });
      const arrowLen = TILE * 0.32;
      visual.base
        .moveTo(-arrowLen, 0)
        .lineTo(arrowLen, 0)
        .lineTo(arrowLen - 8, -7)
        .moveTo(arrowLen, 0)
        .lineTo(arrowLen - 8, 7)
        .stroke({ width: s.isFast ? 4 : 2.5, color });
      visual.root.rotation = directionAngleRad(s.direction);
      return;
    }

    const b = s as Building;
    const color = BUILDING_COLORS[b.kind] ?? 0x555555;
    const operating = (b as { operating?: boolean; active?: boolean }).operating ?? (b as { active?: boolean }).active ?? true;
    const blocked = b.throttle < 0.999 && b.powerRateMW < 0;
    const borderColor = blocked ? PALETTE.buildingWarn : operating ? PALETTE.buildingActive : PALETTE.buildingIdle;

    visual.base.clear();
    visual.base
      .roundRect(-TILE / 2 + 3, -TILE / 2 + 3, TILE - 6, TILE - 6, 8)
      .fill({ color })
      .stroke({ width: 2, color: borderColor });

    if (visual.bar) {
      visual.bar.clear();
      const progress = (b as { progress?: number }).progress ?? 0;
      if (progress > 0) {
        visual.bar
          .rect(-TILE / 2 + 5, TILE / 2 - 8, (TILE - 10) * Math.min(1, progress), 4)
          .fill({ color: PALETTE.power });
      }
    }

    if (visual.ring) {
      visual.ring.clear();
      if (b instanceof IrradiationStation) {
        visual.ring
          .circle(0, -TILE * 0.1, TILE * 0.28)
          .stroke({ width: 3, color: PALETTE.textDim, alpha: 0.35 });
        if (b.fluxRatio > 0) {
          visual.ring
            .arc(0, -TILE * 0.1, TILE * 0.28, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * b.fluxRatio)
            .stroke({ width: 3, color: PALETTE.flux });
        }
      }
    }

    if (visual.label) {
      const extra = b.inputItems.length + b.outputItems.length;
      visual.label.text = extra > 0 ? `${b.label}\n(${extra})` : b.label;
    }
  }

  private syncItems(): void {
    const alive = new Set<number>();
    for (const s of this.world.grid.all()) {
      if (!isBelt(s) || !s.item) continue;
      alive.add(s.item.id);
      let visual = this.itemVisuals.get(s.item.id);
      if (!visual) {
        visual = this.createItemVisual();
        this.itemVisuals.set(s.item.id, visual);
        this.itemLayer.addChild(visual.root);
      }
      this.updateItemVisual(visual, s, s.item);
    }
    for (const [id, visual] of this.itemVisuals) {
      if (!alive.has(id)) {
        visual.root.destroy({ children: true });
        this.itemVisuals.delete(id);
      }
    }
  }

  private createItemVisual(): ItemVisual {
    const root = new Container();
    const dot = new Graphics();
    const ring = new Graphics();
    const label = new Text({ text: "", style: { fontFamily: "sans-serif", fontSize: 8, fill: PALETTE.text } });
    label.anchor.set(0.5);
    label.y = 13;
    root.addChild(dot);
    root.addChild(ring);
    root.addChild(label);
    return { root, dot, ring, label };
  }

  private updateItemVisual(visual: ItemVisual, belt: Belt, item: ItemInstance): void {
    const vecs: Record<Direction, { dx: number; dy: number }> = {
      N: { dx: 0, dy: -1 },
      E: { dx: 1, dy: 0 },
      S: { dx: 0, dy: 1 },
      W: { dx: -1, dy: 0 },
    };
    const v = vecs[belt.direction];
    const offset = (belt.progress - 0.5) * TILE;
    visual.root.x = (belt.x + 0.5) * TILE + v.dx * offset;
    visual.root.y = (belt.y + 0.5) * TILE + v.dy * offset;

    const iso = item.isotope;
    const color = parseInt(iso.color.replace("#", ""), 16);
    visual.dot.clear();
    visual.dot.circle(0, 0, 10).fill({ color }).stroke({ width: 1.5, color: 0x000000, alpha: 0.35 });

    visual.ring.clear();
    if (!iso.stable) {
      const frac = item.remainingFraction(this.world.time);
      const ringColor = frac < 0.25 ? PALETTE.danger : frac < 0.55 ? PALETTE.power : 0xffffff;
      visual.ring.circle(0, 0, 13).stroke({ width: 1, color: 0x000000, alpha: 0.25 });
      visual.ring.arc(0, 0, 13, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac).stroke({ width: 2.5, color: ringColor });
    }
    visual.label.text = `${iso.symbol}-${iso.massNumber}`;
  }
}
