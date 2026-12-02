import {test} from './fixtures.mjs';
import {dnrResponseScenarios} from './dnr-response-scenarios.mjs';

for(const scenario of dnrResponseScenarios)test(scenario.title,
  {tag:['@native-visibility','@native-dnr-response']},async({extension})=>{
    await scenario.run(extension);
  });
