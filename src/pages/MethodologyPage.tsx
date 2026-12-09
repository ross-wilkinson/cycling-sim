import 'katex/dist/katex.min.css';
import { BlockMath } from '../components/common/BlockMath';
import { useNavigate } from 'react-router-dom';
import { COMPARISON_IDEAS, type ComparisonIdea } from '../context/comparisonIdeaPresets';
import { useCourseContext } from '../context/courseContext';
import { useRiderOneConfig } from '../context/riderOneContext';
import { useRiderTwoConfig } from '../context/riderTwoContext';

const GLOSSARY: { term: string; definition: string }[] = [
  {
    term: 'Metabolic Power',
    definition:
      'The rate of metabolic energy consumption, calculated from oxygen consumption and carbon dioxide production using the Péronnet & Massicotte (1991) equation — chosen because it accounts for O₂ and CO₂ not behaving as ideal gases. Default 1620 W.',
  },
  {
    term: 'Mechanical Power Output',
    definition:
      'The rate of mechanical work delivered to the rear wheel: metabolic power × gross efficiency × drivetrain efficiency. Measured in watts.',
  },
  {
    term: 'Gross Efficiency',
    definition:
      'The ratio of mechanical power production to metabolic power consumption. Default 0.23. The upper limit of human muscular efficiency for cycling is estimated around 0.25.',
  },
  { term: 'Rider mass (mᵣ)', definition: 'The mass of the rider, in kilograms. Default 57 kg.' },
  { term: 'Bike mass (m_b)', definition: 'The mass of the bike, in kilograms. Default 7 kg.' },
  {
    term: 'CdA (C_DA)',
    definition: "The bicycle-rider system's drag coefficient due to frontal surface area. Default 0.2565.",
  },
  {
    term: 'Crr (C_RR)',
    definition: 'The coefficient of rolling resistance between tires and riding surface. Default 0.0032 — typical for a road tire on asphalt.',
  },
  {
    term: 'Spoke drag factor (F_W)',
    definition: 'Drag from wheel spokes due to their surface area and rotational velocity. Default 0.0044.',
  },
  { term: 'Gravity (g)', definition: 'Acceleration due to gravity. Default 9.81 m/s².' },
  { term: 'Slope (G_R)', definition: 'The gradient of the riding surface, in percent. Shared by both riders. Default 8.1%.' },
  { term: 'Distance', definition: 'Overground distance of the ride. Shared by both riders. Default 13.8 km.' },
  { term: 'Wind velocity (V_W)', definition: 'The velocity of the wind. Default 0 m/s.' },
  {
    term: 'Wind direction (θ_W)',
    definition: 'The direction of the wind, in degrees. 0° combined with a 0° ride direction is a pure headwind; 180° a pure tailwind.',
  },
  {
    term: 'Ride direction (θ_R)',
    definition: 'The direction the bicycle-rider system is traveling. The angle between this and wind direction determines the wind’s effective headwind/tailwind component.',
  },
  {
    term: 'Air density (ρ)',
    definition: 'The density of the medium the system travels through. Default 1.06 kg/m³ — lower than sea level (~1.223) to reflect Alpe d’Huez’s elevation.',
  },
  { term: 'Drivetrain efficiency (E_C)', definition: "The bicycle drivetrain's efficiency transferring energy from pedals to rear wheel. Default 97.6%." },
  {
    term: 'Overground velocity (V_G)',
    definition: 'The ground velocity of the bicycle-rider system, solved from the relationship between power output and the resistances below.',
  },
];

export function MethodologyPage() {
  const navigate = useNavigate();
  const rider1 = useRiderOneConfig();
  const rider2 = useRiderTwoConfig();
  const course = useCourseContext();

  function loadIdea(idea: ComparisonIdea) {
    rider1.loadPreset(idea.rider1);
    rider2.loadPreset(idea.rider2);
    course.loadCoursePreset(idea.course);
    navigate('/simulator');
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="mb-2 text-3xl font-bold tracking-tight text-fg">Under the Hood</h1>
      <p className="mb-10 max-w-[65ch] text-sm text-fg-muted">
        A glossary of the terms and equations used, plus some comparison ideas to try. Most of the terms and
        equations below come from{' '}
        <a href="https://doi.org/10.1123/jab.14.3.276" target="_blank" rel="noreferrer" className="link-accent">
          Martin et al. (1998)
        </a>
        .
      </p>

      <section className="mb-12">
        <h2 className="mb-4 text-xl font-semibold text-fg">Comparison Ideas</h2>
        <div className="flex flex-col gap-4">
          {COMPARISON_IDEAS.map((idea) => (
            <div key={idea.id} className="card p-4">
              <h3 className="mb-1 text-sm font-semibold text-fg">{idea.title}</h3>
              <p className="mb-3 text-sm text-fg-muted">{idea.prompt}</p>
              <button type="button" onClick={() => loadIdea(idea)} className="btn-primary">
                Load this preset
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="mb-12">
        <h2 className="mb-4 text-xl font-semibold text-fg">Glossary</h2>
        <dl className="flex flex-col gap-3.5">
          {GLOSSARY.map((entry) => (
            <div key={entry.term}>
              <dt className="text-sm font-semibold text-fg">{entry.term}</dt>
              <dd className="max-w-[65ch] text-sm text-fg-muted">{entry.definition}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mb-12">
        <h2 className="mb-4 text-xl font-semibold text-fg">Calculations</h2>
        <div className="flex flex-col gap-4 text-sm text-fg-muted">
          <div>
            <p className="mb-1 text-fg">Power related to aerodynamic resistance:</p>
            <BlockMath math={String.raw`P_{AT} = (V_G + V_W\cos(\theta_R - \theta_W))^2 V_G \tfrac{1}{2}\rho(C_DA + F_W)`} />
          </div>
          <div>
            <p className="mb-1 text-fg">Power related to rolling resistance:</p>
            <BlockMath math={String.raw`P_{RR} = V_G\cos(\tan^{-1}(G_R))C_{RR}(m_r + m_b)g`} />
          </div>
          <div>
            <p className="mb-1 text-fg">Power related to wheel-bearing friction:</p>
            <BlockMath math={String.raw`P_{WB} = V_G(91 + 8.7V_G)\times10^{-3}`} />
          </div>
          <div>
            <p className="mb-1 text-fg">Power related to changes in potential energy:</p>
            <BlockMath math={String.raw`P_{PE} = V_G(m_r + m_b)g\sin(\tan^{-1}(G_R))`} />
          </div>
          <div>
            <p className="mb-1 text-fg">Net and total mechanical power:</p>
            <BlockMath math={String.raw`P_{NET} = P_{AT} + P_{RR} + P_{WB} + P_{PE}`} />
            <BlockMath math={String.raw`P_{TOT} = \frac{P_{NET}}{E_C}`} />
          </div>
          <div>
            <p className="mb-1 text-fg">Relative VO2 and estimated VO2max (relative and absolute):</p>
            <BlockMath
              math={String.raw`\dot{V}O_2 = \frac{P_{met}}{348.67}\times\frac{1000}{m_r}\ \text{(mL·kg}^{-1}\text{·min}^{-1}\text{)}`}
            />
            <BlockMath
              math={String.raw`\dot{V}O_{2max} = \frac{\dot{V}O_2}{f_{\dot{V}O_{2max}}}\ \text{(mL·kg}^{-1}\text{·min}^{-1}\text{)}, \quad f_{\dot{V}O_{2max}} = 0.85 \text{ (default)}, \quad \dot{V}O_{2max} \times \frac{m_r}{1000}\ \text{(L·min}^{-1}\text{)}`}
            />
          </div>
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-xl font-semibold text-fg">References</h2>
        <ul className="list-disc space-y-2 pl-5 text-sm text-fg-muted">
          <li>
            Martin, J. C., Milliken, D. L., Cobb, J. E., McFadden, K. L., &amp; Coggan, A. R. (1998). Validation of a
            mathematical model for road cycling power.{' '}
            <a href="https://doi.org/10.1123/jab.14.3.276" target="_blank" rel="noreferrer" className="link-accent">
              Journal of Applied Biomechanics, 14(3), 276–291.
            </a>{' '}
            — source of the power equations above.
          </li>
          <li>
            Péronnet, F., &amp; Massicotte, D. (1991). Table of nonprotein respiratory quotient: an update.{' '}
            <a href="https://pubmed.ncbi.nlm.nih.gov/1645211/" target="_blank" rel="noreferrer" className="link-accent">
              Canadian Journal of Sport Sciences, 16(1), 23–29.
            </a>{' '}
            — source of the metabolic-power-to-VO2 conversion constant (348.67).
          </li>
          <li className="rounded-md border border-border bg-surface p-3.5">
            <strong className="text-fg">
              Fractional utilization of VO<sub>2max</sub> (80&ndash;90% for decisive climbs and TTs;
              0.85 default across Simulator &amp; Tour Mode).
            </strong>{' '}
            Elite road cyclists sustain roughly 80&ndash;85% of VO<sub>2max</sub> (range
            ~80&ndash;88%, approaching ~90% on maximal ~35&ndash;40 min ascents such as Alpe
            d&apos;Huez) during a decisive 40&ndash;60 minute climb or individual time trial. Over a
            full 4&ndash;5 hour Tour stage, average intensity is much lower (~60&ndash;70% VO
            <sub>2max</sub>); both Tour Mode&apos;s 5.5 W/kg reference power and the Simulator&apos;s
            Fick &amp; KPI VO<sub>2max</sub> estimates default to 85% fVO<sub>2max</sub> (adjustable
            80&ndash;90%) to represent decisive climb/TT physiology rather than whole-stage averages. Literature basis: Joyner, M. J.,
            &amp; Coyle, E. F. (2008). Endurance exercise performance: the physiology of champions.{' '}
            <em>Journal of Physiology, 586</em>(1), 35&ndash;44; Lucia, A., Hoyos, J., &amp;
            Chicharro, J. L. (2001). Physiology of professional road cycling.{' '}
            <em>Sports Medicine, 31</em>(5), 325&ndash;337; Lucia, A., et al. (2003).{' '}
            <em>Medicine &amp; Science in Sports &amp; Exercise, 35</em>(5), 872&ndash;879; Mujika,
            I., &amp; Padilla, S. (2001).{' '}
            <em>Medicine &amp; Science in Sports &amp; Exercise, 33</em>(3), 462&ndash;468;
            Santalla, A., et al. (2012).{' '}
            <em>International Journal of Sports Physiology and Performance, 7</em>(4), 319&ndash;326;
            Coyle, E. F., et al. (1988).{' '}
            <em>Journal of Applied Physiology, 64</em>(6), 2622&ndash;2630; and P&eacute;ronnet, F.,
            &amp; Thibault, G. (1989).{' '}
            <em>Journal of Applied Physiology, 67</em>(1), 453&ndash;465.
          </li>
        </ul>
      </section>
    </div>
  );
}
