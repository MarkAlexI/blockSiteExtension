// Serializable, read-only DOM observation for both browser adapters. A removed
// Cancel control is not enough: the outer async handler can still own the rule
// and keep aria-disabled until its finally block releases the request guard.
export function readRuleDeletionReadiness(ruleId) {
  const row = document.querySelector(`[data-rule-id="${ruleId}"]`);
  const button = row?.querySelector('.delete-btn');
  const sibling = row?.nextElementSibling || (row?.parentNode &&
    Array.from(row.parentNode.children)[Array.from(row.parentNode.children).indexOf(row) + 1]);
  const panel = sibling?.classList.contains('rule-deletion-row') ? sibling : null;
  const timer = panel?.querySelector('[role="timer"]') || row?.querySelector('[role="timer"]');
  const cancel = panel?.querySelector('.delete-cancel') || row?.querySelector('.delete-cancel');
  const ariaDisabled = button?.getAttribute('aria-disabled') ?? null;
  const busy = button?.getAttribute('aria-busy') ?? null;
  return {ruleId, connected: Boolean(button && document.documentElement.contains(button)),
    disabled: Boolean(button?.disabled), ariaDisabled, busy,
    phase: !button ? 'missing' : button.classList.contains('countdown-active') ? 'waiting' :
      button.classList.contains('delete-ready') ? 'ready' : busy === 'true' ? 'pending' :
      ariaDisabled === 'true' ? 'authorizing' : 'idle',
    seconds: timer?.textContent ?? null, cancel: Boolean(cancel), focused: document.activeElement === button,
    hidden: Boolean(document.hidden), hasFocus: typeof document.hasFocus === 'function' ? document.hasFocus() : null,
    active: document.activeElement ? {id: document.activeElement.id, tag: document.activeElement.tagName,
      className: document.activeElement.className} : null,
    writes: globalThis.__bdDeleteWrites?.length ?? 0,
    events: globalThis.__bdDeleteEvents?.slice(-8) ?? []};
}

export function isRuleDeletionIdle(state) {
  return state.connected && !state.disabled && state.ariaDisabled !== 'true' && state.busy !== 'true' &&
    state.phase === 'idle' && state.seconds === null && !state.cancel;
}
