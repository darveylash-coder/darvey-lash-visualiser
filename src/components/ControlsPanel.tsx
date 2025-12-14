import type { Inputs } from "../algorithm";

type Props = {
  inputs: Inputs;
  setInputs: (next: Inputs) => void;
  onGenerate: () => void;
  onLockRootsToggle: () => void;
  rootsLocked: boolean;
  onExport: () => void;
};

export function ControlsPanel({
  inputs,
  setInputs,
  onGenerate,
  onLockRootsToggle,
  rootsLocked,
  onExport,
}: Props) {
  const update = <K extends keyof Inputs>(key: K, value: Inputs[K]) => {
    setInputs({ ...inputs, [key]: value });
  };

  return (
    <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
      <h2 style={{ margin: 0 }}>Darvey Controls</h2>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <label>
          Eye Shape
          <select
            value={inputs.eyeShape}
            onChange={(e) => update("eyeShape", e.target.value as Inputs["eyeShape"])}
          >
            <option value="UP">Up</option>
            <option value="MID">Mid</option>
            <option value="DOWN">Down</option>
          </select>
        </label>

        <label>
          Eye Width
          <select
            value={inputs.eyeWidth}
            onChange={(e) => update("eyeWidth", e.target.value as Inputs["eyeWidth"])}
          >
            <option value="S">Small</option>
            <option value="M">Medium</option>
            <option value="L">Large</option>
          </select>
        </label>

        <label>
          Lash Direction (°)
          <input
            type="number"
            min={-90}
            max={90}
            value={inputs.lashDirectionDeg}
            onChange={(e) => update("lashDirectionDeg", Number(e.target.value))}
          />
        </label>

        <label>
          Tier
          <select
            value={inputs.tier}
            onChange={(e) => update("tier", e.target.value as Inputs["tier"])}
          >
            <option value="BLUE">Blue (Natural)</option>
            <option value="PINK">Pink (Mascara)</option>
            <option value="ORANGE">Orange (Picture Perfect)</option>
          </select>
        </label>

        <label>
          Subcategory
          <select
            value={inputs.subcat}
            onChange={(e) => update("subcat", e.target.value as Inputs["subcat"])}
          >
            <option value="STD">Standard</option>
            <option value="FOX">Fox</option>
            <option value="RABBIT">Rabbit / Deer</option>
          </select>
        </label>

        <label>
          Density (roots)
          <input
            type="number"
            min={40}
            max={220}
            value={inputs.density}
            onChange={(e) => update("density", Number(e.target.value))}
          />
        </label>
      </div>

      <div style={{ display: "grid", gap: 10 }}>
        <label>
          Feather % (softness)
          <input
            type="range"
            min={0}
            max={100}
            value={inputs.featherPct}
            onChange={(e) => update("featherPct", Number(e.target.value))}
          />
          <span>{inputs.featherPct}%</span>
        </label>

        <label>
          Wisp % (movement)
          <input
            type="range"
            min={0}
            max={100}
            value={inputs.wispPct}
            onChange={(e) => update("wispPct", Number(e.target.value))}
          />
          <span>{inputs.wispPct}%</span>
        </label>

        <label>
          Spikes % (structure)
          <input
            type="range"
            min={0}
            max={100}
            value={inputs.spikesPct}
            onChange={(e) => update("spikesPct", Number(e.target.value))}
          />
          <span>{inputs.spikesPct}%</span>
        </label>

        <label>
          Random Seed
          <input
            type="number"
            value={inputs.seed}
            onChange={(e) => update("seed", Number(e.target.value))}
          />
        </label>
      </div>

      <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
        <button onClick={onGenerate}>Generate</button>
        <button onClick={onLockRootsToggle}>
          {rootsLocked ? "Unlock Roots" : "Lock Roots"}
        </button>
        <button onClick={onExport}>Export JSON</button>
      </div>
    </div>
  );
}
