import {test} from './fixtures.mjs';
import {dnrAllowAllScenarios} from './dnr-allow-all-scenarios.mjs';

for(const scenario of dnrAllowAllScenarios)test(scenario.title,
  {tag:['@native-visibility','@native-dnr-allow-all']},async({extension})=>{
    await scenario.run(extension);
  });
