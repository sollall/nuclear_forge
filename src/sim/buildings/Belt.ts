import type { ItemInstance } from "../Item";
import type { Direction } from "../types";
import { allocStructureId } from "./Building";
import type { Structure, StructureKind } from "./Building";

export class Belt implements Structure {
  readonly id: number;
  readonly kind: StructureKind;
  x: number;
  y: number;
  direction: Direction;
  item: ItemInstance | null = null;
  progress = 0;
  readonly tileTraversalSeconds: number;

  constructor(x: number, y: number, direction: Direction, fast = false) {
    this.id = allocStructureId();
    this.x = x;
    this.y = y;
    this.direction = direction;
    this.kind = fast ? "fastBelt" : "belt";
    this.tileTraversalSeconds = fast ? 0.6 : 1.6;
  }

  get isFast(): boolean {
    return this.kind === "fastBelt";
  }

  canAcceptItem(): boolean {
    return this.item === null;
  }

  placeItem(item: ItemInstance): void {
    this.item = item;
    this.progress = 0;
  }
}
