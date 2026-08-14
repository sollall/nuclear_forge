export const PALETTE = {
  bg: 0x151b25,
  grid: 0x2a3547,
  gridStrong: 0x3a4a63,
  belt: 0x394758,
  beltFast: 0x3c5a7a,
  belt2: 0x2c3646,
  building: 0x2a3547,
  buildingBorder: 0x4a6fa5,
  buildingActive: 0x2f7a4f,
  buildingIdle: 0x565f6d,
  buildingWarn: 0xb5502c,
  text: 0xe8eef7,
  textDim: 0x93a2b8,
  power: 0xffd24a,
  goldGlow: 0xffd24a,
  danger: 0xe25858,
  flux: 0x5ad1ff,
};

export const BUILDING_COLORS: Record<string, number> = {
  miner: 0x6b5a3a,
  vault: 0x3a5a6b,
  fusionReactor: 0xb5502c,
  neutronSource: 0x2c6f8c,
  irradiationStation: 0x5a8c2c,
  collisionStation: 0x8c2c6f,
  splitter: 0x6b6b3a,
  buffer: 0x3a4a5a,
};

export function hexToCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, "0")}`;
}
