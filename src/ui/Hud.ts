import type { Game, ToolId } from "../game/Game";
import type { Structure } from "../sim/buildings/Building";
import { Miner } from "../sim/buildings/Miner";
import { Vault } from "../sim/buildings/Vault";
import { FusionReactor } from "../sim/buildings/FusionReactor";
import { NeutronSource } from "../sim/buildings/NeutronSource";
import type { NeutronSourceType } from "../sim/buildings/NeutronSource";
import { IrradiationStation } from "../sim/buildings/IrradiationStation";
import { CollisionStation } from "../sim/buildings/CollisionStation";
import { Splitter } from "../sim/buildings/Splitter";
import { FUSION_REACTIONS, CAPTURE_REACTIONS, getIsotope, ISOTOPES } from "../sim/data";
import { formatRealHalfLife } from "../sim/timescale";
import { rotateDirectionCW } from "../sim/types";
import type { MinerResource } from "../sim/buildings/Miner";

interface ToolDef {
  id: ToolId;
  label: string;
  key: string;
  color: string;
}

const TOOLS: ToolDef[] = [
  { id: "select", label: "選択", key: "Esc", color: "#4a6fa5" },
  { id: "belt", label: "ベルト", key: "1", color: "#394758" },
  { id: "fastBelt", label: "高速ベルト", key: "2", color: "#3c5a7a" },
  { id: "miner", label: "採掘機", key: "3", color: "#6b5a3a" },
  { id: "fusionReactor", label: "融合炉", key: "4", color: "#b5502c" },
  { id: "neutronSource", label: "中性子源プラント", key: "5", color: "#2c6f8c" },
  { id: "irradiationStation", label: "中性子照射ステーション", key: "6", color: "#5a8c2c" },
  { id: "buffer", label: "崩壊バッファ", key: "7", color: "#3a4a5a" },
  { id: "splitter", label: "分離機/隔離", key: "8", color: "#6b6b3a" },
  { id: "collisionStation", label: "衝突ステーション(鉛)", key: "9", color: "#8c2c6f" },
  { id: "vault", label: "貯蔵庫", key: "0", color: "#3a5a6b" },
  { id: "erase", label: "削除", key: "Del", color: "#7a3030" },
];

const MINER_RESOURCES: { id: MinerResource; label: string }[] = [
  { id: "H-1", label: "水素 H-1" },
  { id: "D-2", label: "重水素 D-2" },
  { id: "Pt-196", label: "白金鉱 Pt-196" },
  { id: "Hg-ore", label: "水銀鉱(Hg-196/198混合)" },
  { id: "Pb-208", label: "鉛鉱 Pb-208" },
];

const NEUTRON_TYPES: { id: NeutronSourceType; label: string }[] = [
  { id: "fission", label: "核分裂炉型(熱中性子)" },
  { id: "blanket", label: "融合炉ブランケット型(高速)" },
  { id: "accelerator", label: "加速器型(鉛ルート専用)" },
];

function fusionLabel(recipeId: string): string {
  const r = FUSION_REACTIONS.find((f) => f.id === recipeId)!;
  const ins = r.inputs.map((i) => `${getIsotope(i.isotope).symbol}${i.count > 1 ? `x${i.count}` : ""}`).join("+");
  return `${ins} → ${getIsotope(r.output).symbol}-${getIsotope(r.output).massNumber}`;
}

function captureLabel(reactionId: string): string {
  const r = CAPTURE_REACTIONS.find((c) => c.id === reactionId)!;
  const modeLabel = r.mode === "n2n" ? "(n,2n)" : "n捕獲";
  return `[Route ${r.route}] ${r.input} ${modeLabel} → ${r.output}`;
}

export class Hud {
  private game: Game;
  private root: HTMLElement;
  private inspectorEl!: HTMLElement;
  private trackChips = new Map<string, HTMLElement>();

  constructor(game: Game, host: HTMLElement) {
    this.game = game;
    this.root = host;
    this.buildTopbar();
    this.buildPalette();
    this.buildInspector();
    this.buildTrack();
    this.buildHint();

    game.onSelectionChange = (s) => this.renderInspector(s);
    game.onTick = () => this.tick();

    window.addEventListener("keydown", (e) => {
      const found = TOOLS.find((t) => t.key.toLowerCase() === e.key.toLowerCase());
      if (found) game.setTool(found.id);
    });

    this.renderInspector(null);
  }

  private buildTopbar(): void {
    const el = document.createElement("div");
    el.id = "topbar";
    el.className = "panel";
    el.innerHTML = `
      <span class="title">NUCLEAR FORGE</span>
      <div class="stat"><span class="label">発電</span><span class="value good" id="stat-prod">0 MW</span></div>
      <div class="stat"><span class="label">消費</span><span class="value bad" id="stat-cons">0 MW</span></div>
      <div class="stat">
        <span class="label">電力充足率</span>
        <div id="power-bar-track"><div id="power-bar-fill"></div></div>
      </div>
      <div class="stat"><span class="label">回収した金 (Au-197)</span><span class="value gold" id="stat-gold">0</span></div>
      <div class="stat"><span class="label">金ロス回数</span><span class="value bad" id="stat-loss">0</span></div>
    `;
    this.root.appendChild(el);
  }

  private buildPalette(): void {
    const el = document.createElement("div");
    el.id = "palette";
    el.className = "panel";
    for (const tool of TOOLS) {
      const btn = document.createElement("button");
      btn.className = "tool-btn";
      btn.dataset.tool = tool.id;
      btn.innerHTML = `<span class="swatch" style="background:${tool.color}"></span><span>${tool.label}</span><span class="key">${tool.key}</span>`;
      btn.addEventListener("click", () => {
        this.game.setTool(tool.id);
        this.updatePaletteActive();
      });
      el.appendChild(btn);
    }
    this.root.appendChild(el);
    this.updatePaletteActiveRoot = el;
    this.updatePaletteActive();
  }
  private updatePaletteActiveRoot!: HTMLElement;
  private updatePaletteActive(): void {
    for (const btn of Array.from(this.updatePaletteActiveRoot.children)) {
      btn.classList.toggle("active", (btn as HTMLElement).dataset.tool === this.game.tool);
    }
  }

  private buildHint(): void {
    const el = document.createElement("div");
    el.id = "hint";
    el.className = "panel";
    el.textContent = "ベルト: ドラッグで敷設 / R: 向き回転 / ホイール: ズーム / 中クリックorSpace+ドラッグ: 視点移動";
    this.root.appendChild(el);
  }

  private buildInspector(): void {
    const el = document.createElement("div");
    el.id = "inspector";
    el.className = "panel";
    this.root.appendChild(el);
    this.inspectorEl = el;
  }

  private buildTrack(): void {
    const el = document.createElement("div");
    el.id = "track";
    el.className = "panel";

    const fusionChain = [
      "H-1", "He-4", "Be-8", "C-12", "O-16", "Ne-20", "Mg-24", "Si-28",
      "S-32", "Ar-36", "Ca-40", "Ti-44", "Cr-48", "Fe-52", "Ni-56", "Zn-60",
    ];
    const goldRouteA = ["Pt-196", "Pt-197", "Au-197"];
    const goldRouteB = ["Hg-196", "Hg-197", "Au-197"];
    const goldRouteC = ["Hg-198", "Hg-197"];
    const overshoot = ["Au-197", "Au-198", "Hg-198"];
    const goldRouteD = ["Pb-208", "Au-203", "Hg-203"];

    const rows: { label: string; ids: string[] }[] = [
      { label: "核融合(H→Fe)", ids: fusionChain },
      { label: "ルートA 白金", ids: goldRouteA },
      { label: "ルートB 水銀", ids: goldRouteB },
      { label: "ルートC (n,2n)", ids: goldRouteC },
      { label: "オーバーシュート", ids: overshoot },
      { label: "ルートD 鉛(特殊)", ids: goldRouteD },
    ];

    for (const row of rows) {
      const rowEl = document.createElement("div");
      rowEl.className = "track-row";
      const labelEl = document.createElement("div");
      labelEl.className = "track-row-label";
      labelEl.textContent = row.label;
      rowEl.appendChild(labelEl);
      row.ids.forEach((id, idx) => {
        if (idx > 0) {
          const arrow = document.createElement("span");
          arrow.className = "arrow";
          arrow.textContent = "→";
          rowEl.appendChild(arrow);
        }
        rowEl.appendChild(this.makeChip(id));
      });
      el.appendChild(rowEl);
    }

    this.root.appendChild(el);
  }

  private makeChip(isotopeId: string): HTMLElement {
    if (this.trackChips.has(isotopeId)) return this.trackChips.get(isotopeId)!.cloneNode(true) as HTMLElement;
    const iso = getIsotope(isotopeId);
    const chip = document.createElement("div");
    chip.className = "chip";
    if (!iso.stable) chip.classList.add(iso.halfLifeSeconds && iso.halfLifeSeconds < 5 ? "risk" : "safe");
    chip.innerHTML = `<div>${iso.symbol}-${iso.massNumber}</div><div class="hl">${iso.stable ? "安定" : formatRealHalfLife(iso.halfLifeSeconds)}</div>`;
    chip.title = iso.name;
    chip.dataset.isotope = isotopeId;
    this.trackChips.set(isotopeId, chip);
    return chip;
  }

  private tick(): void {
    const w = this.game.world;
    (document.getElementById("stat-prod") as HTMLElement).textContent = `${w.powerProduction.toFixed(0)} MW`;
    (document.getElementById("stat-cons") as HTMLElement).textContent = `${w.powerConsumption.toFixed(0)} MW`;
    (document.getElementById("stat-gold") as HTMLElement).textContent = `${w.totalGoldBanked}`;
    (document.getElementById("stat-loss") as HTMLElement).textContent = `${w.decayLossCount}`;
    const fill = document.getElementById("power-bar-fill") as HTMLElement;
    fill.style.width = `${Math.round(w.powerEfficiency * 100)}%`;
    fill.style.background = w.powerEfficiency < 0.999 ? "#e25858" : "linear-gradient(90deg, #3fa66a, #5ad1ff)";

    document.querySelectorAll<HTMLElement>("#track .chip[data-isotope]").forEach((chip) => {
      const isoId = chip.dataset.isotope!;
      chip.classList.toggle("discovered", w.discovered.has(isoId));
      if (w.discovered.has(isoId)) {
        chip.style.background = getIsotope(isoId).color;
        chip.style.borderColor = getIsotope(isoId).color;
      } else {
        chip.style.background = "";
        chip.style.borderColor = "";
      }
    });

    if (this.game.selected) this.renderInspector(this.game.selected, true);
    this.updatePaletteActive();
  }

  private renderInspector(s: Structure | null, refreshOnly = false): void {
    const el = this.inspectorEl;
    if (!s) {
      el.innerHTML = `<div class="empty">建屋を選択すると<br/>ここに詳細が表示されます</div>`;
      return;
    }

    if (s instanceof Miner) {
      if (!refreshOnly) {
        el.innerHTML = `<h3>採掘機</h3>`;
        const row = document.createElement("div");
        row.className = "row";
        row.innerHTML = `<label>資源</label>`;
        const sel = document.createElement("select");
        for (const r of MINER_RESOURCES) {
          const opt = document.createElement("option");
          opt.value = r.id;
          opt.textContent = r.label;
          if (r.id === s.resource) opt.selected = true;
          sel.appendChild(opt);
        }
        sel.addEventListener("change", () => (s.resource = sel.value as MinerResource));
        row.appendChild(sel);
        el.appendChild(row);
      }
      return;
    }

    if (s instanceof FusionReactor) {
      if (!refreshOnly) {
        el.innerHTML = `<h3>融合炉</h3>
          <div class="row"><label>反応式</label></div>
          <div class="row"><select id="ins-recipe"></select></div>
          <div class="row"><label>温度</label><input id="ins-temp" type="range" min="0" max="100" value="${s.temperature}"/></div>
          <div class="row"><label>密度</label><input id="ins-density" type="range" min="0" max="100" value="${s.density}"/></div>
          <div class="row"><label>状態</label><span id="ins-status"></span></div>
          <div class="row"><label>電力</label><span id="ins-power"></span></div>
          <div class="row"><label>進捗</label><div class="bar-track"><div class="bar-fill" id="ins-progress"></div></div></div>`;
        const sel = el.querySelector("#ins-recipe") as HTMLSelectElement;
        for (const r of FUSION_REACTIONS) {
          const opt = document.createElement("option");
          opt.value = r.id;
          opt.textContent = fusionLabel(r.id) + (r.energyMeV < 0 ? " (吸熱)" : "");
          if (r.id === s.selectedRecipeId) opt.selected = true;
          sel.appendChild(opt);
        }
        sel.addEventListener("change", () => {
          s.selectedRecipeId = sel.value;
          s.progress = 0;
        });
        (el.querySelector("#ins-temp") as HTMLInputElement).addEventListener("input", (e) => {
          s.temperature = Number((e.target as HTMLInputElement).value);
        });
        (el.querySelector("#ins-density") as HTMLInputElement).addEventListener("input", (e) => {
          s.density = Number((e.target as HTMLInputElement).value);
        });
      }
      (el.querySelector("#ins-status") as HTMLElement).textContent = s.active ? "稼働中" : "停止(燃料/出力待ち)";
      (el.querySelector("#ins-power") as HTMLElement).textContent = `${s.powerRateMW >= 0 ? "+" : ""}${s.powerRateMW.toFixed(1)} MW`;
      (el.querySelector("#ins-progress") as HTMLElement).style.width = `${Math.round(s.progress * 100)}%`;
      return;
    }

    if (s instanceof NeutronSource) {
      if (!refreshOnly) {
        el.innerHTML = `<h3>中性子源プラント</h3>
          <div class="row"><label>種別</label></div>
          <div class="row"><select id="ins-type"></select></div>
          <div class="row"><label>状態</label><span id="ins-status"></span></div>
          <div class="row"><label>消費電力</label><span id="ins-power"></span></div>`;
        const sel = el.querySelector("#ins-type") as HTMLSelectElement;
        for (const t of NEUTRON_TYPES) {
          const opt = document.createElement("option");
          opt.value = t.id;
          opt.textContent = t.label;
          if (t.id === s.sourceType) opt.selected = true;
          sel.appendChild(opt);
        }
        sel.addEventListener("change", () => (s.sourceType = sel.value as NeutronSourceType));
      }
      (el.querySelector("#ins-status") as HTMLElement).textContent = s.active ? "稼働中" : "電力不足で停止";
      (el.querySelector("#ins-power") as HTMLElement).textContent = `${s.powerRateMW.toFixed(1)} MW`;
      return;
    }

    if (s instanceof IrradiationStation) {
      if (!refreshOnly) {
        el.innerHTML = `<h3>中性子照射ステーション</h3>
          <div class="row"><label>反応</label></div>
          <div class="row"><select id="ins-recipe"></select></div>
          <div class="row"><label>中性子束</label><div class="bar-track"><div class="bar-fill" id="ins-flux"></div></div></div>
          <div class="row"><label>状態</label><span id="ins-status"></span></div>
          <div class="row"><label>電力</label><span id="ins-power"></span></div>
          <div class="row"><label>進捗</label><div class="bar-track"><div class="bar-fill" id="ins-progress"></div></div></div>`;
        const sel = el.querySelector("#ins-recipe") as HTMLSelectElement;
        for (const r of CAPTURE_REACTIONS) {
          const opt = document.createElement("option");
          opt.value = r.id;
          opt.textContent = captureLabel(r.id);
          if (r.id === s.selectedReactionId) opt.selected = true;
          sel.appendChild(opt);
        }
        sel.addEventListener("change", () => {
          s.selectedReactionId = sel.value;
          s.progress = 0;
        });
      }
      (el.querySelector("#ins-flux") as HTMLElement).style.width = `${Math.round(s.fluxRatio * 100)}%`;
      (el.querySelector("#ins-status") as HTMLElement).textContent = s.operating ? "稼働中" : "停止(原料/中性子束不足)";
      (el.querySelector("#ins-power") as HTMLElement).textContent = `${s.powerRateMW.toFixed(1)} MW`;
      (el.querySelector("#ins-progress") as HTMLElement).style.width = `${Math.round(s.progress * 100)}%`;
      return;
    }

    if (s instanceof CollisionStation) {
      if (!refreshOnly) {
        el.innerHTML = `<h3>衝突ステーション</h3>
          <div class="row"><label>反応</label></div>
          <div class="row">Pb-208 + 光子パルス → Au-203</div>
          <div class="row"><label>状態</label><span id="ins-status"></span></div>
          <div class="row"><label>電力</label><span id="ins-power"></span></div>
          <div class="row"><label>進捗</label><div class="bar-track"><div class="bar-fill" id="ins-progress"></div></div></div>
          <div class="row" style="color:#e25858">Au-203は超短命。隣接に即時回収用の貯蔵庫/高速ベルトを配置すること。</div>`;
      }
      (el.querySelector("#ins-status") as HTMLElement).textContent = s.operating ? "稼働中" : "停止(原料/加速器ビーム不足)";
      (el.querySelector("#ins-power") as HTMLElement).textContent = `${s.powerRateMW.toFixed(1)} MW`;
      (el.querySelector("#ins-progress") as HTMLElement).style.width = `${Math.round(s.progress * 100)}%`;
      return;
    }

    if (s instanceof Splitter) {
      if (!refreshOnly) {
        el.innerHTML = `<h3>分離機/隔離ステーション</h3>
          <div class="row"><label>フィルタ同位体</label></div>
          <div class="row"><select id="ins-filter"></select></div>
          <div class="row"><label>一致 → 方向</label><button class="dir-btn" id="ins-match-dir"></button></div>
          <div class="row"><label>それ以外 → 方向</label><button class="dir-btn" id="ins-default-dir"></button></div>
          <div class="row" style="color:#93a2b8">金(Au-197)を検知して安全な方向へ自動で振り分けます。中性子源から離れた方向に設定してください。</div>`;
        const sel = el.querySelector("#ins-filter") as HTMLSelectElement;
        for (const iso of ISOTOPES) {
          const opt = document.createElement("option");
          opt.value = iso.id;
          opt.textContent = `${iso.symbol}-${iso.massNumber}`;
          if (iso.id === s.filterIsotopeId) opt.selected = true;
          sel.appendChild(opt);
        }
        sel.addEventListener("change", () => (s.filterIsotopeId = sel.value));
        const matchBtn = el.querySelector("#ins-match-dir") as HTMLButtonElement;
        const defBtn = el.querySelector("#ins-default-dir") as HTMLButtonElement;
        matchBtn.addEventListener("click", () => {
          s.matchDirection = rotateDirectionCW(s.matchDirection);
          matchBtn.textContent = s.matchDirection;
        });
        defBtn.addEventListener("click", () => {
          s.defaultDirection = rotateDirectionCW(s.defaultDirection);
          defBtn.textContent = s.defaultDirection;
        });
        matchBtn.textContent = s.matchDirection;
        defBtn.textContent = s.defaultDirection;
      }
      return;
    }

    if (s instanceof Vault) {
      el.innerHTML = `<h3>貯蔵庫</h3><table id="ins-table"></table>`;
      const table = el.querySelector("#ins-table") as HTMLElement;
      const entries = Array.from(s.collected.entries()).sort((a, b) => b[1] - a[1]);
      if (entries.length === 0) {
        table.innerHTML = `<tr><td colspan="2" style="color:#93a2b8">まだ何も届いていません</td></tr>`;
      } else {
        table.innerHTML = entries
          .map(([id, count]) => `<tr><td>${getIsotope(id).symbol}-${getIsotope(id).massNumber}</td><td style="text-align:right">${count}</td></tr>`)
          .join("");
      }
      return;
    }

    // ベルト・崩壊バッファなど
    const kindLabel: Record<string, string> = {
      belt: "ベルト",
      fastBelt: "高速ベルト",
      buffer: "崩壊バッファ",
    };
    el.innerHTML = `<h3>${kindLabel[s.kind] ?? s.kind}</h3><div class="row" style="color:#93a2b8">設定項目はありません</div>`;
  }
}
