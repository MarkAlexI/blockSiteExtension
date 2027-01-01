// Two Options, one Popup, and three independent HTTP witnesses for reader #18.
export const READER_TAB_COUNT = 6;

export function usesPreparedReaderTabs(platform, tags) {
  return platform === 'darwin' && tags.includes('@native-reader-tabs');
}

export function preparedReaderTabs(pages) {
  if (pages.length !== READER_TAB_COUNT || new Set(pages).size !== READER_TAB_COUNT ||
      pages.some(page => page.isClosed() || page.url() !== 'about:blank')) {
    throw new Error('Native reader scenario requires six distinct fresh blank tabs');
  }
  const remaining = [...pages];
  return {
    async take() {
      const page = remaining.shift();
      if (!page) throw new Error('Native reader scenario exhausted its prepared tabs');
      if (page.isClosed() || page.url() !== 'about:blank') {
        throw new Error('Prepared native reader tab was closed or navigated before use');
      }
      // newPage creates a foreground tab. Preserve that action for each role.
      await page.bringToFront();
      return page;
    },
    assertConsumed() {
      if (remaining.length) throw new Error('Native reader scenario did not use all prepared tabs');
    }
  };
}
