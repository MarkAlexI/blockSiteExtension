import { test, expect, send } from './fixtures.mjs';
import { cacheUsage, requireCacheUsage, observeRedirectCache, hasCacheSignal,
  requireWarmRedirectCache } from './native-redirect-cache-evidence.mjs';
import { installNavigationRestartObserver, readNavigationRestartObserver,
  removeNavigationRestartObserver } from './navigation-restart-observer.mjs';

test('Navigation cache: native warm 301 and 302 responses obey Basic and exhausted Daily Limit rules',
  { tag: ['@native-visibility', '@native-http-cache'] }, async ({ extension: e, nativeRedirectCacheFixture: fixture }) => {
    const entries = [301, 302].flatMap((status, i) => ['always', 'daily_limit'].map((mode, j) =>
      fixture.createCase(status, mode, 1081 + i * 2 + j)));
    const assignment = (listId, daily) => ({ listId, disabledByUser: false, blockingMode: daily ? 'daily_limit' : 'always',
      schedule: null, dailyLimit: daily ? { minutes: 1 } : null });
    await e.seed({ pro: true, active: 'general', rawUsage: { version: 2, ...cacheUsage, lastSample: null }, rules: [
      ...entries.map(entry => ({ id: entry.ruleId, blockURL: entry.sourceUrl.split('#')[0], redirectURL: '',
        category: 'social', isWhitelist: false, assignments: [assignment('list-1', entry.mode === 'daily_limit')] })),
      { id: 1089, blockURL: 'unrelated-r10-budget.bd-e2e.test', redirectURL: '', category: 'social', isWhitelist: false,
        assignments: ['general', 'list-1'].map(listId => ({ ...assignment(listId, true), dailyLimit: { minutes: 10 } })) }
    ] });
    const options = await e.openOptions(); await e.reconcile(options);
    const observer = await e.newPage(`chrome-extension://${e.id}/manifest.json`);
    await observer.evaluate(installNavigationRestartObserver);
    const evidence = { extensionId: e.id, cases: [], storageEvents: [], browserVersion: e.context.browser().version(),
      nativeNetwork: { routeInterception: false, origin: fixture.origin, spki: fixture.spki,
        hostResolverRules: fixture.hostResolverRules }, requests: fixture.requests };
    const read = async () => {
      const state = await e.state(['statistics']); requireCacheUsage(state.dailyRuleUsage);
      return { usage: state.dailyRuleUsage, statistics: state.statistics, installed: state.dnr };
    };
    const activate = async listId => {
      const state = await e.state();
      const response = await send(options, 'rules:activateList', { listId,
        expectedGeneration: state.rulesGeneration ?? null,
        expectedListRevision: state.ruleListRevisions?.[listId] ?? null });
      expect(response.success, JSON.stringify(response)).toBe(true);
      await expect.poll(async () => (await e.state()).activeRuleListId).toBe(listId);
      await expect.poll(async () => (await e.state()).dnr.filter(rule => entries.some(entry => entry.ruleId === rule.id))
        .map(rule => rule.id).sort((a, b) => a - b)).toEqual(listId === 'list-1' ? entries.map(entry => entry.ruleId) : []);
      if (listId === 'list-1') {
        const sourceRules = (await e.state()).dnr.filter(rule => entries.some(entry => entry.ruleId === rule.id));
        expect(new Set(sourceRules.map(rule => rule.condition.urlFilter)).size, 'four distinct production rule targets').toBe(4);
      }
    };
    const hits = entry => Object.fromEntries(['redirect', 'landing'].map(kind => [kind,
      fixture.requests.filter(r => r.caseId === entry.caseId && r.kind === kind).length]));
    const document = page => page.evaluate(() => window.__bdCacheVisit);
    let primary;
    try {
      for (const entry of entries) {
        const item = { entry }; evidence.cases.push(item);
        const page = await e.newPage(entry.neutralUrl); await page.bringToFront();
        const cdp = await e.context.newCDPSession(page), network = observeRedirectCache(cdp), executed = [];
        let caseError;
        page.on('console', message => { if (message.text().startsWith('bd-r10-executed:')) executed.push(message.text().slice(16)); });
        try {
          await cdp.send('Network.enable');
          item.before = await read();
          for (const phase of ['cold', 'warm']) {
            network.phase(phase);
            await page.locator('#navigate').click();
            await expect(page).toHaveURL(entry.landingUrl);
            await expect.poll(() => document(page), { message: `${phase} landing is a complete new document` })
              .toMatchObject({ href: entry.landingUrl, pageshowPersisted: false });
            if (phase === 'warm') await expect.poll(() => hasCacheSignal(network.events, 'warm'),
              { message: 'native HTTP cache reuse, with no routed requests' }).toBe(true);
            item[phase] = { ...await read(), document: await document(page), hits: hits(entry) };
            if (phase === 'cold') await page.goto(entry.neutralUrl);
          }
          // Check the warm prerequisite before activating any protection.
          expect(item.warm.hits).toEqual(item.cold.hits);
          expect(item.warm.document.token).toBe(item.cold.document.token);
          await page.goto(entry.neutralUrl); network.phase('protected');
          await activate('list-1');
          try { await page.locator('#navigate').click(); }
          catch (error) { if (!page.url().startsWith(`chrome-extension://${e.id}/blocked.html`)) throw error; }
          await expect(page).toHaveURL(new RegExp(`^chrome-extension://${e.id}/blocked\\.html`));
          await expect(page.locator('#blockedHeading')).toBeVisible();
          await expect.poll(async () => (await read()).statistics.totalBlocked).toBe(item.warm.statistics.totalBlocked + 1);
          item.blocked = { ...await read(), url: page.url(), executed: [...executed], hits: hits(entry),
            allowedResourceCount: await page.locator('#allowed-resource').count() };
          item.network = [...network.events];
        } catch (error) { caseError = error; }
        finally {
          network.close(); item.cleanupErrors = [];
          for (const close of [() => cdp.detach(), () => page.close()]) {
            try { await close(); } catch (error) { item.cleanupErrors.push(String(error)); }
          }
          if (!caseError && item.cleanupErrors.length) caseError = new Error(item.cleanupErrors.join('; '));
        }
        if (caseError) throw caseError;
        await activate('general');
      }
      evidence.storageEvents = (await observer.evaluate(readNavigationRestartObserver)).events;
      requireWarmRedirectCache(evidence);
    } catch (error) { primary = error; }
    finally {
      try { evidence.storageEvents = (await observer.evaluate(readNavigationRestartObserver)).events; }
      catch (error) { evidence.observationError = String(error); if (!primary) primary = error; }
      try { await observer.evaluate(removeNavigationRestartObserver); }
      catch (error) { evidence.cleanupError = String(error); if (!primary) primary = error; }
      if (primary) evidence.primaryError = String(primary);
      await e.testInfo.attach('native-warm-redirect-cache', { contentType: 'application/json', body: JSON.stringify(evidence) });
    }
    if (primary) throw primary;
  });
