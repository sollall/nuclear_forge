import { Building } from "./Building";
import type { StructureKind } from "./Building";
import type { ItemInstance } from "../Item";
import type { Direction } from "../types";

/**
 * 同位体分離機 / 隔離・回収ステーション兼用ビルド。
 * filterIsotopeId に一致するアイテムを matchDirection へ、それ以外を defaultDirection へ振り分ける。
 * 隔離ステーションとして使う場合は filterIsotopeId="Au-197"、matchDirection を中性子源から
 * 離れた安全な方向に向けて配置する。
 */
export class Splitter extends Building {
  readonly kind: StructureKind = "splitter";
  readonly label = "分離機";
  filterIsotopeId = "Au-197";
  matchDirection: Direction = "N";
  defaultDirection: Direction = "E";

  matchQueue: ItemInstance[] = [];
  defaultQueue: ItemInstance[] = [];

  constructor(x: number, y: number) {
    super(x, y);
    this.inputCapacity = 2;
  }

  receiveInput(item: ItemInstance): void {
    if (item.isotopeId === this.filterIsotopeId) {
      this.matchQueue.push(item);
    } else {
      this.defaultQueue.push(item);
    }
  }

  canAcceptInput(): boolean {
    return this.matchQueue.length < 3 && this.defaultQueue.length < 3;
  }
}
