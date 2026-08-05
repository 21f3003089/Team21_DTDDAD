import { Check, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";

const stages = [
  { after: 0, label: "Checking your direction", detail: "Making sure your niche and goal belong together." },
  { after: 4_000, label: "Shaping four focused weeks", detail: "Turning your goal into measurable creator actions." },
  { after: 16_000, label: "Balancing the workload", detail: "Fitting each action around your available time and days." },
];

export function RoadmapBuildOverlay() {
  const [stage, setStage] = useState(0);

  useEffect(() => {
    const timers = stages.slice(1).map((item, index) =>
      window.setTimeout(() => setStage(index + 1), item.after),
    );
    return () => timers.forEach(window.clearTimeout);
  }, []);

  return (
    <section className="roadmap-builder" role="status" aria-live="polite">
      <div className="builder-scene" aria-hidden="true">
        <span className="builder-spark builder-spark--one"><Sparkles /></span>
        <span className="builder-spark builder-spark--two"><Sparkles /></span>
        <div className="builder-character">
          <span className="builder-character__face"><i /><i /><b /></span>
          <span className="builder-character__body" />
          <span className="builder-character__shadow" />
        </div>
        <span className="builder-card builder-card--one"><Check size={13} /> Goal</span>
        <span className="builder-card builder-card--two"><Check size={13} /> Time</span>
      </div>
      <span className="eyebrow">Building your roadmap</span>
      <h2>{stages[stage].label}</h2>
      <p>{stages[stage].detail}</p>
      <div className="builder-progress" aria-hidden="true"><i /></div>
      <small>This usually takes under a minute. Keep this page open.</small>
    </section>
  );
}
