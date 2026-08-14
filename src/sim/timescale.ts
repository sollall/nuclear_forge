/**
 * 実半減期(秒)をゲーム内半減期(秒)へ対数圧縮してマッピングする。
 * アンカー点は 4.4 節の区分(秒オーダー/分オーダー/無期限)に沿って調整可能。
 */
export interface TimeScaleAnchor {
  realSeconds: number;
  gameSeconds: number;
}

export const TIME_SCALE_ANCHORS: TimeScaleAnchor[] = [
  { realSeconds: 1e-16, gameSeconds: 3 },
  { realSeconds: 1, gameSeconds: 8 },
  { realSeconds: 60, gameSeconds: 16 },
  { realSeconds: 3600, gameSeconds: 45 },
  { realSeconds: 71604, gameSeconds: 90 },
  { realSeconds: 230904, gameSeconds: 150 },
  { realSeconds: 232893.84, gameSeconds: 180 },
  { realSeconds: 3.15e7, gameSeconds: 1800 },
];

export const EFFECTIVELY_STABLE_GAME_SECONDS = 1e9;

const sortedAnchors = [...TIME_SCALE_ANCHORS].sort((a, b) => a.realSeconds - b.realSeconds);

export function realHalfLifeToGameSeconds(realSeconds: number): number {
  if (realSeconds <= 0) return 0;
  const logReal = Math.log10(realSeconds);
  const first = sortedAnchors[0];
  const last = sortedAnchors[sortedAnchors.length - 1];

  if (realSeconds >= last.realSeconds) {
    if (realSeconds >= 3.15e9) return EFFECTIVELY_STABLE_GAME_SECONDS;
    const prev = sortedAnchors[sortedAnchors.length - 2];
    const slope = (last.gameSeconds - prev.gameSeconds) / (Math.log10(last.realSeconds) - Math.log10(prev.realSeconds));
    return last.gameSeconds + slope * (logReal - Math.log10(last.realSeconds));
  }
  if (realSeconds <= first.realSeconds) {
    return first.gameSeconds;
  }

  for (let i = 0; i < sortedAnchors.length - 1; i++) {
    const a = sortedAnchors[i];
    const b = sortedAnchors[i + 1];
    if (realSeconds >= a.realSeconds && realSeconds <= b.realSeconds) {
      const la = Math.log10(a.realSeconds);
      const lb = Math.log10(b.realSeconds);
      const t = lb === la ? 0 : (logReal - la) / (lb - la);
      return a.gameSeconds + t * (b.gameSeconds - a.gameSeconds);
    }
  }
  return last.gameSeconds;
}

export function formatRealHalfLife(realSeconds: number | undefined): string {
  if (realSeconds === undefined) return "安定";
  if (realSeconds < 1e-9) return `${(realSeconds * 1e9).toFixed(2)} ns`;
  if (realSeconds < 1e-3) return `${(realSeconds * 1e6).toFixed(2)} μs`;
  if (realSeconds < 1) return `${(realSeconds * 1e3).toFixed(2)} ms`;
  if (realSeconds < 60) return `${realSeconds.toFixed(2)} 秒`;
  if (realSeconds < 3600) return `${(realSeconds / 60).toFixed(2)} 分`;
  if (realSeconds < 86400) return `${(realSeconds / 3600).toFixed(2)} 時間`;
  if (realSeconds < 3.15e7) return `${(realSeconds / 86400).toFixed(2)} 日`;
  return `${(realSeconds / 3.15e7).toFixed(2)} 年`;
}
