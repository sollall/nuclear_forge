import type { Structure } from "./buildings/Building";

export class Grid {
  readonly width: number;
  readonly height: number;
  private cells: (Structure | undefined)[];

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.cells = new Array(width * height);
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  private index(x: number, y: number): number {
    return y * this.width + x;
  }

  get(x: number, y: number): Structure | undefined {
    if (!this.inBounds(x, y)) return undefined;
    return this.cells[this.index(x, y)];
  }

  set(x: number, y: number, structure: Structure | undefined): void {
    if (!this.inBounds(x, y)) return;
    this.cells[this.index(x, y)] = structure;
  }

  isEmpty(x: number, y: number): boolean {
    return this.inBounds(x, y) && this.cells[this.index(x, y)] === undefined;
  }

  *all(): IterableIterator<Structure> {
    for (const s of this.cells) {
      if (s) yield s;
    }
  }
}
