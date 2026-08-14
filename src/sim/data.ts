import isotopesJson from "../data/isotopes.json";
import reactionsJson from "../data/reactions.json";
import type { CaptureReaction, FusionReaction, IsotopeDef, SpecialReaction } from "./types";

export const ISOTOPES: IsotopeDef[] = isotopesJson as IsotopeDef[];
export const FUSION_REACTIONS: FusionReaction[] = reactionsJson.fusionReactions as FusionReaction[];
export const CAPTURE_REACTIONS: CaptureReaction[] = reactionsJson.captureReactions as CaptureReaction[];
export const SPECIAL_REACTIONS: SpecialReaction[] = reactionsJson.specialReactions as SpecialReaction[];

const isotopeById = new Map(ISOTOPES.map((i) => [i.id, i]));

export function getIsotope(id: string): IsotopeDef {
  const iso = isotopeById.get(id);
  if (!iso) throw new Error(`Unknown isotope: ${id}`);
  return iso;
}

export function findCaptureReactionsFor(isotopeId: string): CaptureReaction[] {
  return CAPTURE_REACTIONS.filter((r) => r.input === isotopeId);
}

export function findFusionReactionsFor(inputIsotopeIds: string[]): FusionReaction[] {
  const set = new Set(inputIsotopeIds);
  return FUSION_REACTIONS.filter((r) => r.inputs.every((i) => set.has(i.isotope)));
}
