import { CoursePanel } from '../components/course/CoursePanel';
import { RiderParameterPanel } from '../components/rider-panel/RiderParameterPanel';
import { SimulationResults } from '../components/results/SimulationResults';
import { useCourseContext } from '../context/courseContext';
import { useRiderOneConfig } from '../context/riderOneContext';
import { useRiderTwoConfig } from '../context/riderTwoContext';
import { useSimulationResult } from '../hooks/useSimulationResults';

export function SimulatorPage() {
  const rider1 = useRiderOneConfig();
  const rider2 = useRiderTwoConfig();
  const { activeRoute } = useCourseContext();
  const result = useSimulationResult(rider1.config, rider2.config, activeRoute);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <header className="mb-8">
        <h1 className="mb-2 text-3xl font-bold tracking-tight text-fg">
          Compare two riders on any course
        </h1>
        <p className="max-w-3xl text-fg-muted">
          Set each rider&apos;s body, power and equipment, load a route, and see who finishes first
          and where the time is won or lost.
        </p>
      </header>
      <div className="flex flex-col gap-8 lg:flex-row lg:gap-10">
        <aside className="flex flex-col gap-6 lg:w-[400px] lg:shrink-0">
          <div>
            <h2 className="mb-1.5 text-lg font-semibold text-fg">Parameters</h2>
            <p className="text-sm text-fg-muted">
              Adjust each rider&apos;s mechanical and physiological inputs to dynamically simulate
              performance.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <RiderParameterPanel label="Rider 1" accentClassName="text-rider1" rider={rider1} />
            <RiderParameterPanel label="Rider 2" accentClassName="text-rider2" rider={rider2} />
          </div>
        </aside>

        <section className="min-w-0 flex-1 flex flex-col gap-6">
          <CoursePanel rider1={rider1} rider2={rider2} />
          <SimulationResults
            rider1={rider1.config}
            rider2={rider2.config}
            route={activeRoute}
            result={result}
          />
        </section>
      </div>
    </div>
  );
}
