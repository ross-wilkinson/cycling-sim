import { useState } from 'react';
import { RiderParameterPanel } from '../components/rider-panel/RiderParameterPanel';
import { useRiderOneConfig } from '../context/riderOneContext';
import { useRiderTwoConfig } from '../context/riderTwoContext';

type SimulatorTab = 'route' | 'static-analysis' | 'static-breakdown';

const TABS: { id: SimulatorTab; label: string }[] = [
  { id: 'route', label: 'Route Head-to-Head' },
  { id: 'static-analysis', label: 'Static Analysis' },
  { id: 'static-breakdown', label: 'Static Power Breakdown' },
];

export function SimulatorPage() {
  const rider1 = useRiderOneConfig();
  const rider2 = useRiderTwoConfig();
  const [activeTab, setActiveTab] = useState<SimulatorTab>('route');

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 lg:flex-row">
      <aside className="flex flex-col gap-6 lg:w-[420px] lg:shrink-0">
        <div>
          <h2 className="mb-1 font-sans text-base font-semibold text-fg">Parameters</h2>
          <p className="text-sm text-fg-muted">
            Adjust each rider&apos;s mechanical and physiological inputs to dynamically simulate performance.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <RiderParameterPanel label="Rider 1" accentClassName="text-rider1" rider={rider1} />
          <RiderParameterPanel label="Rider 2" accentClassName="text-rider2" rider={rider2} />
        </div>
      </aside>

      <section className="min-w-0 flex-1">
        <div role="tablist" aria-label="Simulation views" className="flex flex-wrap gap-2 border-b border-border">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`-mb-px border-b-2 px-3 py-2 text-sm font-semibold transition-colors ${
                activeTab === tab.id
                  ? 'border-rider1 text-rider1'
                  : 'border-transparent text-fg-muted hover:text-fg'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="pt-4" role="tabpanel">
          {activeTab === 'route' && <RouteSimulationTabPlaceholder />}
          {activeTab === 'static-analysis' && <StaticAnalysisTabPlaceholder />}
          {activeTab === 'static-breakdown' && <StaticBreakdownTabPlaceholder />}
        </div>
      </section>
    </div>
  );
}

// Replaced with real content in Milestones 7-8 (charts, KPI cards, upload flow).
function RouteSimulationTabPlaceholder() {
  return <p className="text-sm text-fg-muted">Route upload and head-to-head simulation coming soon.</p>;
}
function StaticAnalysisTabPlaceholder() {
  return <p className="text-sm text-fg-muted">Static comparison table and chart coming soon.</p>;
}
function StaticBreakdownTabPlaceholder() {
  return <p className="text-sm text-fg-muted">Power breakdown chart coming soon.</p>;
}
