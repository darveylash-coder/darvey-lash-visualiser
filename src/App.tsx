import { useMemo, useState } from "react";
import { EyeCanvas } from "./components/EyeCanvas";
import { ControlsPanel } from "./components/ControlsPanel";
import { generateMap } from "./algorithm";
import type { Inputs } from "./algorithm";
import { downloadJSON } from "./export";

export default function App() {
  const [inputs, setInputs] = useState<Inputs>({
    eyeShape: "MID",
    eyeWidth: "M",
    lashDirectionDeg: 0,
    tier: "PINK",
    subcat: "STD",
    featherPct: 70,
    wispPct: 22,
    spikesPct: 12,
    density: 130,
    seed: 42,
  });

  const [rootsLocked, setRootsLocked] = useState(false);
  const [lockedSeed, setLockedSeed] = useState<number | null>(null);

  const [showRoots, setShowRoots] = useState(true);
  const [showLashes, setShowLashes] = useState(true);

  const generated = useMemo(() => {
    const seedToUse = rootsLocked && lockedSeed !== null ? lockedSeed : inputs.seed;
    return generateMap({ ...inputs, seed: seedToUse });
  }, [inputs, rootsLocked, lockedSeed]);

  const onGenerate = () => setInputs((p) => ({ ...p, seed: p.seed + 1 }));

  const onLockRootsToggle = () => {
    setRootsLocked((prev) => {
      const next = !prev;
      if (next) setLockedSeed(inputs.seed);
      else setLockedSeed(null);
      return next;
    });
  };

  const onExport = () => {
    downloadJSON(`darvey_map_seed_${inputs.seed}.json`, {
      inputs,
      rootsLocked,
      generated,
      meta: { createdAt: new Date().toISOString() },
    });
  };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "420px 1fr", height: "100vh" }}>
      <div style={{ borderRight: "1px solid #eee", overflow: "auto" }}>
        <ControlsPanel
          inputs={inputs}
          setInputs={setInputs}
          onGenerate={onGenerate}
          onLockRootsToggle={onLockRootsToggle}
          rootsLocked={rootsLocked}
          onExport={onExport}
        />

        <div style={{ padding: 16, display: "flex", gap: 10 }}>
          <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <input type="checkbox" checked={showRoots} onChange={(e) => setShowRoots(e.target.checked)} />
            Show Roots
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <input type="checkbox" checked={showLashes} onChange={(e) => setShowLashes(e.target.checked)} />
            Show Lashes
          </label>
        </div>
      </div>

      <div style={{ padding: 20 }}>
        <EyeCanvas
          roots={generated.roots}
          extensions={generated.extensions}
          width={980}
          height={520}
          showRoots={showRoots}
          showLashes={showLashes}
        />
      </div>
    </div>
  );
}
