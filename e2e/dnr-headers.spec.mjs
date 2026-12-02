import {test} from './fixtures.mjs';
import {dnrHeaderScenarios} from './dnr-headers-scenarios.mjs';

for(const scenario of dnrHeaderScenarios)test(scenario.title,
  {tag:['@native-visibility','@native-dnr-headers']},async({extension})=>{
    await scenario.run(extension);
  });
