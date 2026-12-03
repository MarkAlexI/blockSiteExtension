import {test} from './fixtures.mjs';
import {dnrResponseScenarios} from './dnr-response-scenarios.mjs';

// Budgets in this scenario are inactive invariants. Native focus capture is
// unrelated to response-stage DNR, so use the ordinary installed-browser path.
for(const scenario of dnrResponseScenarios)test(scenario.title,
  {tag:['@native-dnr-response']},async({extension})=>{
    await scenario.run(extension);
  });
