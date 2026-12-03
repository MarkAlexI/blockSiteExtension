import {test} from './fixtures.mjs';
import {dnrResponseScenarios} from './dnr-response-scenarios.mjs';

// Finish the worker catalog and initial Options document before Playwright
// attaches. The ordinary persistent launch can stall before returning a context
// for this disposable static-rules runtime. Native focus capture is not needed.
for(const scenario of dnrResponseScenarios)test(scenario.title,
  {tag:['@native-dnr-response','@native-i18n']},async({extension})=>{
    await scenario.run(extension);
  });
