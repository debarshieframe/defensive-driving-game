import l1 from './level1.js'; import l2 from './level2.js'; import l3 from './level3.js'; import l4 from './level4.js'; import l5 from './level5.js'; import practice from './practice.js';
export const LEVELS = [l1, l2, l3, l4, l5];
export { practice };
// Order of play. Quizzes sit between levels, as in the storyboard.
export const FLOW = [{ level: 1 }, { level: 2 }, { quiz: 'signs' }, { level: 3 }, { quiz: 'decisions' }, { level: 4 }, { quiz: 'conditions' }, { level: 5 }, { report: true }];
