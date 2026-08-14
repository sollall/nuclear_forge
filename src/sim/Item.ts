import { getIsotope } from "./data";
import { realHalfLifeToGameSeconds } from "./timescale";

let nextItemId = 1;

export class ItemInstance {
  readonly id: number;
  isotopeId: string;
  spawnedAt: number;
  /** 崩壊で生成物に変わった直後の1フレームだけ立つフラグ(演出トリガー用) */
  justDecayed = false;

  constructor(isotopeId: string, spawnedAt: number) {
    this.id = nextItemId++;
    this.isotopeId = isotopeId;
    this.spawnedAt = spawnedAt;
  }

  get isotope() {
    return getIsotope(this.isotopeId);
  }

  /** ゲーム内秒に換算した半減期。安定核なら undefined */
  gameHalfLifeSeconds(): number | undefined {
    const iso = this.isotope;
    if (iso.stable || iso.halfLifeSeconds === undefined) return undefined;
    return realHalfLifeToGameSeconds(iso.halfLifeSeconds);
  }

  /** 残り寿命の割合(0=今にも崩壊, 1=生成直後)。安定なら1 */
  remainingFraction(now: number): number {
    const halfLife = this.gameHalfLifeSeconds();
    if (halfLife === undefined) return 1;
    const elapsed = now - this.spawnedAt;
    return Math.max(0, 1 - elapsed / halfLife);
  }

  /** 決定的崩壊判定。崩壊したら true を返し、同位体を書き換える */
  tickDecay(now: number): boolean {
    this.justDecayed = false;
    const iso = this.isotope;
    if (iso.stable || iso.halfLifeSeconds === undefined || !iso.decayProduct) return false;
    const halfLife = this.gameHalfLifeSeconds()!;
    if (now - this.spawnedAt >= halfLife) {
      this.isotopeId = iso.decayProduct;
      this.spawnedAt = now;
      this.justDecayed = true;
      return true;
    }
    return false;
  }
}
