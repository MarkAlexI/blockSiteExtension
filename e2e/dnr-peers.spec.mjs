import {test} from './fixtures.mjs';
import {dnrPeerScenarios} from './dnr-peers-scenarios.mjs';

for(const scenario of dnrPeerScenarios)test(scenario.title,
  {tag:['@native-dnr-peers']},async({extension})=>{
    await scenario.run(extension);
  });
