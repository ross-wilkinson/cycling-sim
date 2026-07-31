export interface ContactLink {
  label: string;
  url: string;
}

/**
 * Bio/contact content for the About page, kept in one small config object
 * so it's obviously the place to edit — sourced from the site owner's 2026
 * resume and confirmed links. The LinkedIn URL is a deliberate placeholder:
 * do not fabricate it, wait for the real one.
 */
export const ABOUT_CONTENT = {
  name: 'Ross Wilkinson, Ph.D.',
  bioParagraphs: [
    'I hold a Ph.D. in Neuromechanics from the University of Queensland, where my research used computational modeling to study bicycle-rider dynamics during cycling.',
    'From late 2019 to mid-2022, I was a Postdoctoral Researcher and Scientific Advisor split between the University of Colorado Boulder and Specialized Bicycle Components, researching cycling biomechanics and equipment effects — the work this app is built on.',
    'Most recently, I was a Research Scientist at Google (2022–2025), where I led validation studies for Pixel Watch health algorithms — Sleep Stages, heart rate, SpO2, and Irregular Rhythm Notification — across Pixel Watch 1 through 4, including two FDA submissions. I also developed a novel RPE-based VO2max testing protocol there, which is a nice bit of overlap with what this app estimates.',
  ],
  originStory: [
    "In 2021, Dr. Rodger Kram and I published “Nose-down saddle tilt improves gross efficiency during seated-uphill cycling” in the European Journal of Applied Physiology. We wanted to translate that finding into something tangible for cycling enthusiasts, so I built this app around the same comparison we used in the paper: translating a 2% improvement in gross efficiency into time savings on Alpe d'Huez, a famous 13.8km climb averaging 8.1%, often featured in the Tour de France.",
    "I based the example on the most-cited record ascent time for Alpe d'Huez — 37 minutes 35 seconds, by Marco Pantani — and estimated that he averaged an astonishing 6.54 W/kg during the climb.",
  ],
  contactLinks: [
    { label: 'Personal site', url: 'https://ross-wilkinson.github.io/' },
    { label: 'GitHub', url: 'https://github.com/ross-wilkinson' },
    { label: 'Email', url: 'mailto:rossduncanwilkinson@gmail.com' },
    // TODO: LinkedIn URL not yet supplied — add it here once available, don't guess it.
  ] satisfies ContactLink[],
};
