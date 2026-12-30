// Preserve the unfiltered local suite and its ordering. CI runs the same files
// in isolated jobs; native timers remain serial inside each job.
export const testFiles = Object.freeze([
  'dialogs.spec.mjs',
  'close-behavior.spec.mjs',
  'rule-pack-telemetry.spec.mjs',
  'url-safety.spec.mjs',
  'navigation-chain.spec.mjs',
  'startup-gate.spec.mjs',
  'scripting-serialization.spec.mjs',
  'navigation-boundary.spec.mjs',
  'web-accessible-resources.spec.mjs',
  'password-dialog.spec.mjs',
  'backup-import.spec.mjs',
  'accessibility.spec.mjs',
  'chromium.spec.mjs',
  'recovery.spec.mjs',
  'readers.spec.mjs',
  'stale.spec.mjs',
  'focus.spec.mjs',
  'pomodoro.spec.mjs',
  'focus-sound.spec.mjs',
  'popup-native.spec.mjs',
  'popup-reopen.spec.mjs',
  'popup-layout.spec.mjs',
  'calendar.spec.mjs',
  'day-boundary.spec.mjs',
  'scheduled-expiry.spec.mjs',
  'idle-native.spec.mjs',
  'alarm-batch-native.spec.mjs',
  'cold-message-native.spec.mjs',
  'multi-window-native.spec.mjs',
  'session-restore-native.spec.mjs',
  'frames-native.spec.mjs',
  'frame-requests.spec.mjs',
  'frame-processes.spec.mjs',
  'navigation-trace.spec.mjs',
  'dnr-priorities.spec.mjs',
  'dnr-main-frame.spec.mjs',
  'dnr-allow-all.spec.mjs',
  'dnr-headers.spec.mjs',
  'dnr-peers.spec.mjs',
  'dnr-empty-peer.spec.mjs',
  'dnr-response.spec.mjs',
  'no-vary-search.spec.mjs',
  'warm-redirect-cache.spec.mjs',
  'popup-tab-target.spec.mjs',
  'pro-feedback.spec.mjs',
  'startup-restore-native.spec.mjs',
  'focus-restart-native.spec.mjs',
  'overdue.spec.mjs',
  'startup-responsiveness.spec.mjs',
  'fresh-install-popup.spec.mjs',
  'upgrade.spec.mjs',
  'mutation-recovery.spec.mjs'
]);

const lifecycleFiles = new Set([
  'day-boundary.spec.mjs',
  'scheduled-expiry.spec.mjs',
  'idle-native.spec.mjs',
  'alarm-batch-native.spec.mjs',
  'cold-message-native.spec.mjs',
  'startup-restore-native.spec.mjs',
  'focus-restart-native.spec.mjs',
  'startup-responsiveness.spec.mjs',
  'fresh-install-popup.spec.mjs',
  'mutation-recovery.spec.mjs'
]);

// Network/URL coverage grew enough to reach the Linux job limit. Move whole
// files, preserving their tests, order within each file and native fixtures.
const networkFiles = new Set([
  'url-safety.spec.mjs',
  'navigation-chain.spec.mjs',
  'frames-native.spec.mjs',
  'frame-requests.spec.mjs',
  'frame-processes.spec.mjs',
  'navigation-trace.spec.mjs',
  'dnr-priorities.spec.mjs',
  'dnr-main-frame.spec.mjs',
  'dnr-allow-all.spec.mjs',
  'dnr-headers.spec.mjs',
  'dnr-peers.spec.mjs',
  'dnr-empty-peer.spec.mjs',
  'dnr-response.spec.mjs',
  'no-vary-search.spec.mjs',
  'warm-redirect-cache.spec.mjs',
  'web-accessible-resources.spec.mjs'
]);

export const linuxTestGroups = Object.freeze(['core', 'network', 'lifecycle', 'overdue', 'upgrade']);
// Retain the native audio environment of files moved from core.
export const linuxAudioGroups = Object.freeze(['core', 'network', 'upgrade']);

// Same initial acceptance scope as Firefox's 24 macOS smoke scenarios. These
// files use native headed browsers without Linux-only shortcuts or audio.
export const macosSmokeFiles = Object.freeze([
  'chromium.spec.mjs', 'readers.spec.mjs', 'stale.spec.mjs',
  'focus.spec.mjs', 'frames-native.spec.mjs'
]);

export function selectTestFiles(group = 'all') {
  if (!['all', ...linuxTestGroups, 'macos-smoke'].includes(group)) throw new Error(`Unknown BD_E2E_GROUP: ${group}`);
  if (group === 'macos-smoke') return testFiles.filter(file => macosSmokeFiles.includes(file));
  return testFiles.filter(file => group === 'all' ||
    (file === 'upgrade.spec.mjs' ? group === 'upgrade' :
      file === 'overdue.spec.mjs' ? group === 'overdue' :
      lifecycleFiles.has(file) ? group === 'lifecycle' :
      networkFiles.has(file) ? group === 'network' : group === 'core'));
}
