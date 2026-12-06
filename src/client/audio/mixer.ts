// Volume sliders for the settings screen. Self-contained so the UI can mount it anywhere.
import { getVolumes, setVolume, play, Volumes } from "./engine";

const ROWS: [keyof Volumes, string, string][] = [
  ["master", "Master", "ui.confirm"], ["sfx", "Effects", "hit.crit"], ["music", "Music", ""], ["ambience", "Ambience", ""], ["ui", "Menus", "ui.click"],
];

/** Fill `el` with one slider per bus. Values save on change (this device only). */
export function mountMixer(el: HTMLElement) {
  const v = getVolumes();
  el.innerHTML = ROWS.map(([k, label]) =>
    `<label style="display:flex;align-items:center;gap:8px;margin:4px 0"><span style="min-width:72px">${label}</span>` +
    `<input type="range" min="0" max="100" step="5" value="${Math.round(v[k] * 100)}" data-bus="${k}" style="flex:1;max-width:220px">` +
    `<span data-val="${k}" style="min-width:34px;text-align:right">${Math.round(v[k] * 100)}%</span></label>`).join("");
  el.querySelectorAll<HTMLInputElement>("input[data-bus]").forEach((inp) => {
    const k = inp.dataset.bus as keyof Volumes, row = ROWS.find((r) => r[0] === k)!;
    inp.oninput = () => { setVolume(k, Number(inp.value) / 100); const out = el.querySelector(`[data-val="${k}"]`); if (out) out.textContent = `${inp.value}%`; };
    inp.onchange = () => { if (row[2]) play(row[2]); };
  });
}
