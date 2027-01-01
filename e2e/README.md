# BlockDistraction Chromium E2E **5.8.2**

## 5.8.2 Daily Limit history and native focus ordering

Two headed native upgrade-group cases cover the current package without update and a pinned 5.8.1→current replacement while a matching page is cached. Only a trusted persisted pageshow with unchanged token/timeOrigin/draft and no origin GET counts as a restore. An upgrade-induced fresh document is recorded separately. Both scenarios require subsequent real Back/Forward traversal, observed active elapsed time, exact hidden/frozen budget, native alarm and DNR, and independent blocked/allowed HTTP gates before worker reads. Native ActivityLog is a request/callback journal, not a storage commit receipt or raw DOM listener inspector.

## 5.8.1 Daily Limit update recovery

Foreground near-expiry control and pinned 5.7.12 / 5.8.0 upgrade scenarios keep the matching document focused while a pre-opened hidden browser manager replaces the extension. Require native deadline delivery, actual HTTP blocking, durable usage and DNR state. Native acceptance is pending.

## 5.8.0 UI acceptance

Existing native blocking-page and Main menu scenarios now record actual layout and assert 44 CSS px navigation/Close targets. Main menu keeps the 320–2560 px frame, LTR/RTL and native zoom/toolbar probes. No new scenario or browser support claim; full native candidate acceptance is pending.

## Linux CI inventory (2026-12-30)

Current grouped candidate: **161 = 81 core + 50 network + 16 lifecycle +
1 overdue + 13 upgrade**, plus independent 24-case macOS sets. The old
131-case Linux core was cancelled after 128 successful bodies on `55d83af`;
both macOS sets passed, with no observed direct-worker fallback. The new
whole-file network shard retains the desktop/audio setup, 20-minute job limit,
all assertions and the aggregate gate. See [CI groups](ci-groups.md).
The 5.7.13 partition passed all eight hosted E2E jobs at 3f4501b7 (run
52697725340). A macOS pass alone is not proof of CDP transport recovery.
The 5.8.0 candidate needs its own native run.

## Daily Limit observer lifecycle

The injected visibility observer stops its own listener after extension context
invalidation. Temporary message-delivery failures keep a live observer active. Node lifecycle tests cover teardown, reinjection
and late responses; native extension update/reload acceptance remains separate.

## Native catalog timeout settlement

Node WebSocket can emit close synchronously while still CONNECTING (Undici
#4741). The worker catalog observer records its primary timeout error before
closing the owned socket, so close cannot turn that failure into an undefined
successful observation. Node/Undici versions and socket state accompany the
existing bounded transport diagnostic. The setup deadline, one eligible
bootstrap reconnect, native catalog gate and all 24 macOS bodies stay intact.
Clock-controlled regression cases replay the observed silent bootstrap followed
by an unopened replacement, synchronous close after evaluation stalls, and a
real catalog reply. A stalled native browser still fails readiness; these tests
do not establish a native macOS rerun or repair the browser's CDP endpoint.

## Native backup-file recovery (150)

The real file input selects one path three times: oversized, malformed JSON,
then a corrected UTF-8 backup with a BOM and a Unicode profile name. An oversized
file must reject before File.text; the native malformed read completes before a
test-only gate holds its result. A trusted conflicting Clear All activation must
not prompt or mutate. Every rejected phase preserves rules, profiles, settings
and exact inactive Daily Limit milliseconds, announces the localized error and
releases the input and action lock. The corrected same-name selection needs one
real native confirmation, one production replaceAll, two refreshed Options,
cleared old usage, the Unicode profile and a native blocked navigation.

No file contents, native read results, confirmation or successful write are
fabricated. Firefox 128 accepts only its observed unmanaged confirm through
WebDriver; later Firefox's advertised automatic handler is not raced.
The evidence gate has independent negative controls; unit models are not native
browser acceptance. The current inventories are Chromium 130 core / 149 overall,
Firefox 105 core / 150 overall, including 45 required Firefox 128 bodies.
No retry, timeout, release file or historical/macOS smoke selection changes.
Android file pickers remain separate coverage.


## Recovery storage failure (149)

The owned browser profile injects a rejected reset write before calling the native storage API. This is fault injection, not a reproduced native quota failure. Real UI and trusted Enter/Escape must keep the original protection and rule intact, announce the localized save error, unlock controls after rejection, and allow cancellation. Another Options still requires the original password; only its later explicit authenticated deletion may remove the rule. Cancellation restores the same opener if it survives, or exactly Add rule if another Options refresh removed it. No hash or password-verification result is fabricated.

Current selection: Chromium 129 core bodies / 148 overall; Firefox 104 core / 149 overall, including 44 in the required Firefox 128 group. Existing retries, deadlines, historical ESR 115 and 24-case macOS smoke sets are unchanged. Android Back and actual storage quota exhaustion remain outside this scenario.


## Native password recovery (148)

The real UI creates the old password and performs license-key recovery. A test
probe holds the native reset call before commit, then holds only its real
successful acknowledgement. Escape and duplicate Enter cannot close/replay that
write. A second Options document still requires the old password before commit
and can cancel independently. The real success alert/reload then clears the old
document; a newly created password rejects the old password in the other Options
and authorizes exactly one explicit deletion. Native storage and WebCrypto
results are never fabricated. The probe is restricted to the owned test profile.

Firefox 128 reports the real recovery alert without an automatic BiDi handler;
the scenario accepts that observed alert through native WebDriver. A later
Firefox's advertised automatic handler remains responsible for its alert.
No page-level alert replacement or invented reload is used.

The shared evidence gate has negative controls; model tests do not establish
native behavior. Scenario 148 remains required in core and Firefox 128 (44 bodies).
This is desktop coverage; Android Back remains a separate manual check.

## Native close behavior (146, 147)

Scenario 146 drives the production Rule Packs/schedule dialogs, a test-only
native popover, trusted Escape and exact focus return. Where the browser exposes
CloseWatcher, it also creates two test-only custom closers before the first
user input in a new document: one Escape closes that group. Earlier interaction
can leave extra activation allowance, so a reused document is not this control. On
Firefox 128 the API diagnostic is explicitly unsupported; native dialog behavior
still has to pass. A real WebCrypto result is held after completion, cancelled,
then released after a new password prompt has a fresh draft. The old result must
not authorize deletion, erase that draft or close the new prompt. Removing the
opener separately requires focus to return to Add rule.

Scenario 147 uses a genuine action Popup and XTEST pointer, typing and Escape.
It requires one native view, trusted Delete clicks, unchanged rules/password
state, and an empty prompt on reopen. It reports modal-only and whole-surface
browser dismissal separately: a destroyed Popup cannot claim in-document focus
restoration. These are Linux headed desktop tests, not Android Back tests.

Run Firefox with `node runner.mjs --headed --filter=146` and `--filter=147`.
Chromium uses `close-behavior.spec.mjs` in the existing required core group.
Firefox 128 also requires both bodies. Existing deadlines/retries remain intact.
The Chromium spec prepares the window manager and XTEST backend before the
extension fixture launches. Its no-activation diagnostic opens `/manifest.json`
at the extension root and rejects CDP navigation errors before polling readiness.
No CloseWatcher handler or popover is added to the shipped extension.

## Native C0 URL padding scenario 145

Five rule spellings and sixteen URL cases separate ignored C0 padding from
encoded controls inside paths, double encoding, DEL, foreign hosts and queries.
Require 170 native visits, 30 blocks before HTTP, 140 fresh HTTP/DOM identities,
five rejected canonical aliases and an unchanged inactive Daily Limit budget.
Padding-only input must be rejected without installing a filter. Trailing DEL
remains encoded; the existing substring rule for `left` still matches `left%7F`.
The native tabs.url projection and independent positive/negative controls remain
mandatory. This extends the existing real HTTP fixture, without document routes.

## Native control-character URL scenario 144

Four rule spellings and eighteen URL cases distinguish literal TAB/LF/CR stripping
from encoded %09/%0A/%0D paths, including controls inside the HTTP scheme,
double encoding, hostname TAB, URL padding and query
controls. Require 152 native visits, 18 blocks before HTTP, 134 fresh HTTP/DOM
identities and four rejected canonical aliases. Expected serialization is explicit
corpus data; production matchers consume captured native tabs.url with only the
unique marker replaced. Inactive Daily Limit budgets and remainders stay exact.
The existing offline Firefox proxy and Chromium loopback DNS mapping are retained;
Playwright document route fulfillment is not used.

## Native backslash URL scenario 143

Four rule spellings and twelve URL cases distinguish raw path separators,
backslash-style HTTP input, repeated separators, encoded %5C, double-encoded
%255C, encoded slashes and backslashes inside queries. Require 104 native visits,
14 blocks before HTTP, 90 fresh HTTP/DOM identities and four rejected aliases.
Expected serialized URLs are declared independently; production matchers consume
captured native tabs.url with only the unique path marker replaced. Inactive
Daily Limit budgets and exact remainders survive additions, duplicates and removal.
Fixture transport remains offline HTTP proxy in Firefox and real loopback HTTP
behind Chromium DNS mapping, without Playwright document route fulfillment.

## Native URL authority scenario 142

Four rule spellings and twelve URL cases distinguish actual hostnames from
userinfo, encoded credentials, repeated @ signs, deceptive username text and
unrelated query text. Require 104 native visits, 30 blocks before HTTP, 74 fresh
HTTP/DOM documents, four rejected canonical duplicates and exact inactive budgets.
Native tabs.url and location.href may retain credentials or redact them exactly;
hostname, port, path and query must remain unchanged. HTTP receipts carry the
actual destination without userinfo. Production matchers use captured native URLs.
The fixture uses the existing offline Firefox proxy or Chromium loopback DNS
mapping; navigation requests are not fulfilled by Playwright routes.

## Native IPv6 loopback scenario 141

Five rule spellings and seven URL spellings cover expanded, zero-padded,
compressed and embedded-IPv4 forms of ::1. Every run performs 110 visits:
50 unarmed preflights, 50 armed visits, and 10 removal controls. Require
40 blocks before HTTP and 70 fresh HTTP/DOM identities. Every allowed numeric
document must traverse a real IPv6 socket. Two listeners share one owned port:
::1 serves IPv6, while 127.0.0.1 serves Chromium's existing DNS controls.
Firefox's two .test controls retain its offline proxy. Native tabs.url,
production matchers, duplicate rejection and exact inactive budgets are checked.

## Native numeric IPv4 scenario 140

Seven rule spellings and ten URL spellings cover compact, integer, hexadecimal,
octal, percent-encoded and dotted IPv4 hosts. Every run performs 196 visits:
91 unarmed preflights, 91 armed visits, and 14 rule-removal controls. Require
77 blocks before HTTP and 119 fresh HTTP/DOM identities. Numeric requests use
a real loopback server in both engines; only the two Firefox .test controls
use its existing offline proxy. Production matchers consume captured tabs.url.
Canonical aliases must reject duplicate rules, independent Basic controls and
deceptive-host/path controls must agree, and exact inactive budgets remain
123417/43991 ms. No shared launcher or fixture preferences change.

## Native URL boundary scenario 139

Scenario 139 carries its unique visit marker in the path, preserving absent
queries, explicit empty `?`/`#`, and fragments. Four phases cover final `^`,
`^|`, a caret separator between path parts, and literal `%5E` versus `%255E`.
Every run performs 100 unconditional native visits: 46 unarmed preflights,
46 armed visits, and 8 rule-removal controls. The production predicate and
compiled selector consume captured `tabs.url`; independent positive/negative
controls, zero-length end matches, fresh HTTP/DOM UUIDs and exact inactive
budgets are required. Chromium uses real loopback HTTP and Firefox uses its
real HTTP proxy; document requests are never fulfilled by a Playwright route.


## Native special URL encoding scenario 138

Four differential phases compare literal/encoded pipe and plus, separators and
double encoding. All navigation attempts execute independently of the model.
The production predicate and compiled selector receive the browser's captured
tabs.url representation; original typed input is diagnostic only. Each phase
also has an independent Basic positive control, unrelated-path negative control
and two real API deletion controls. Across four phases: 80 attempts; native
block/HTTP counts are observed per browser. Exact inactive budgets and the
unrelated rule persist. Uses the existing reserved HTTP fixture, without route
fulfillment. The caret before the port retains advanced DNR syntax explicitly.

## Native URL canonicalization scenario 137

Six phases exercise Unicode and punycode targets, literal and percent-encoded
dot segments, unreserved ~ versus %7E/%7e, double-encoding controls, domain
boundaries and partial-path suffixes. Real rules:add/rules:delete calls install and remove native filters.
Each run requires 39 unarmed preflights, 39 armed visits (21 blocked before
HTTP, 18 allowed) and six removal controls: 84 attempts and 63 fresh HTTP/DOM
identities. Compiler and JS matcher run in the installed production extension;
ASCII serialized expectations are declared independently. Exact inactive
budgets 123417/43991 ms, lastSample=null and the unrelated saved rule persist.
Chrome uses real loopback HTTP behind DNS mappings; Firefox uses its native
loopback HTTP proxy. Neither transport fulfills these document requests.

## Persistent empty DNR peer scenario 129

Chromium 129 installs the manifest-only DNR helper first and BlockDistraction
second using the existing native Load unpacked dialog in an owned headed Linux
profile. Both registrations must remain enabled UNPACKED paths after a clean
Browser.close and a new browser PID. CLI/CDP reinstallation cannot satisfy the
oracle. A local marker survives while worker-global and storage.session markers
must be absent in the new browser lifetime.

After shutdown the reader hashes the actual production rules.json and rules.fbs
under Default/DNR Extension Rules/<production-id>. The first controlled blocked
request runs before the harness selects/evaluates the worker or creates fresh
extension UI. Native getDynamicRules, real Basic rule edit, zero blocked origin
hits, an independent allowed HTTP control, released old destination and exact
123417/43991/60000ms inactive budgets are required. The helper never gains rules,
background scripts or host permissions. This is a cross-browser invariant test;
Firefox DNRStore/startupCache internals are not copied into Chromium assertions.

Run `xvfb-run -a npx playwright test dnr-empty-peer.spec.mjs` from e2e. The body
is required in core; macOS smoke stays 24. Release files and existing scenario/setup deadlines are unchanged by this
fixture. This candidate needs its own
native hosted acceptance; a pre-CDP environment failure is not a scenario pass.

## Cross-process frame request scenario 130

The WebUI bindings map url.mojom.Url through url_converter.ts to a plain string.
Read lastCommittedUrl, siteUrl and processLockUrl directly; the underlying Mojo
struct's .url member is not the generated WebUI JavaScript shape. The collector
and its oracle tests enforce that same contract, including exact fragments,
missing/ambiguous document rejection and native receiver cleanup.

Chromium 130 reuses the six 121 document/control cases on 127.0.0.1/.2/.3.
The read-only process-internals WebUI supplies raw active FrameInfo trees,
RenderProcessHost IDs, routing IDs and site locks. Separate ports or requested
isolation flags cannot substitute for different actual native process IDs.
These browser host IDs are distinct from OS PIDs and extension frame IDs.
The native hierarchy and exact URL/fragments must match the independent DOM
tree; raw webRequest types/parents must still match scripting frame IDs.

The WebUI has one Mojo receiver. Its initial final tree response must render
before the read-only collector binds; no production document is reloaded or
instrumented. Basic and exhausted Daily Limit iframe documents remain loaded,
top-level controls are blocked before origin hits, parent/child documents and
process identities survive, statistics increase by exactly two blocks and all
inactive millisecond budgets stay exact. Only the existing disposable 121
runtime adds read-only webRequest. Production permissions and worker bytes
remain unchanged.

Run `npx playwright test frame-processes.spec.mjs` from e2e. The body is required
in core; original 121 keeps its single-IP/different-port fixture and assertions.
Workers/importScripts, process swaps, Android, active elapsed usage and sleep/wake
remain separate scopes. Local Node/model acceptance does not establish a native
Chromium OOPIF pass.

## CI setup correction 2026-12-03

Scenario 128 uses the ordinary installed Chromium/Playwright launch. Its exact
Daily Limit budgets are inactive invariants; it does not measure tab focus or
foreground elapsed time. Only `@native-dnr-response` selects its disposable
static ruleset and owned HTTP fixture. All DNR/POST/header/readback/cleanup
assertions remain unchanged. Native visibility and cold/startup scenarios keep
their dedicated launch paths.

The native install prerequisite has two bounded phases: up to 15 seconds for
target discovery and the real worker catalog, then up to 15 seconds for the
real localized Options document and page cleanup. A failed or expired worker
cannot start the second phase. Polling cannot renew either deadline. The native
process CDP startup deadline, scenario timeouts, retries=0 and strict macOS gate
remain unchanged. Phase timings are attached to successful preparation and
document-timeout diagnostics. Own full CI acceptance remains required.

## Response header conditions scenario 128

RuleCondition.responseHeaders is distinct from RuleAction.responseHeaders.
Chromium 128+ can match response headers after a request reaches the server;
Firefox 128/158 do not support those condition fields. This test separates the
contracts instead of treating unsupported conditions as working filters.

Chromium runs 30 cases across static/dynamic/session in two source orders:
early/late POST block, header mismatch, excluded-header veto, late redirect,
response modification, lower/equal/higher allowance cutoffs and a late allowance
that cannot undo an early block. Six families have exact-URL causal controls:
change only server headers or remove the earlier blocker. Native HTTP records
prove POST-body arrival before late block, original and landing requests for
late redirect, and no rewriting of already sent request headers. All 30 original
URLs work after cleanup. Expected totals:126 attempts /30 blocked responses,
120 HTTP probe/landing requests and90 control documents.

Firefox separately asserts the unsupported boundary: static rules ignore both
condition keys and block before HTTP even when headers would not match.
Per-rule disable/restore proves ownership. Four dynamic/session batches must
reject an unsupported condition atomically while retaining a valid sentinel;
sentinel removal/restoration supplies positive controls. Expected totals:
30 attempts /16 blocks,14 HTTP probes,12 documents. This does not claim Firefox
response-condition support. Both branches preserve exact budgets/history and
ordinary production blocks. Release permissions/worker bytes stay unchanged;
only the owned temporary runtime gains a generated static fixture. Its minute
alarm is paused for manual API rules and restored before production checks.

## allowAllRequests frame inheritance scenario 125

The disposable runtime adds only an owned static ruleset and retains all release
permissions and production worker bytes. Six cases cover static/dynamic/session
owner rules on main_frame and sub_frame, in both installation orders. Different
origins host the parent, child and grandchild; each document makes same-origin
native fetches so intentional blocks do not generate CORS diagnostics. Every
origin has explicit lower/equal/higher-priority block rules in another ruleset.

The owner and descendants retain the lower/equal exemption, while higher
priority requests, a sibling outside an allowed child, the parent and another
tab remain controlled. A native hash link keeps document tokens/timeOrigin and
encoded fragments. A plain allow document loses inherited permissions. Removing
the owner rule (or its disposable static ruleset) and navigating back to the
exact original URL is the causal negative control; the rule is then restored.
HTTP tokens and zero origin
hits distinguish an allowed response from a real pre-request block. An unblocked
resource in every document is a positive connectivity control.

The oracle checks all manual rule readbacks, original ruleset/alarm restoration,
all usage snapshots and observed writes at 123417/43991/60000ms, lastSample=null,
and complete production daily statistics for Basic/exhausted Daily Limit blocks.
This is warm single-extension API acceptance; active elapsed-time accounting,
headers, other extensions, cold startup, OOPIF and mobile remain separate scopes.
Scenario 125 is accepted by the current headed CI in both engines, including
Firefox 128 compatibility. Mac smoke remains 24; existing bodies/helpers remain.

## HTTP header precedence scenario 126

A disposable static ruleset and native dynamic/session rules exercise both
request and response headers against an owned no-store HTTP echo server.
Six allowance cases cover allow/allowAllRequests in each source with header
modifiers at priorities 10, 20 and 30 against allowance priority 20. Removing
the owner is a causal control; inherited allowance uses native reload to obtain
a fresh document at the exact same URL. Nine collision cases rotate the highest
set/append/remove rule through all three sources with distinct priorities.
Request append uses lowercase accept from Chromium's supported allowlist.

Each order yields 21 native fetches and 18 documents: 42 fetches and 36 documents
in total. The oracle correlates server request echoes and original sent response
headers with page-visible results, exact URLs/fragments, rule readbacks and
cleanup. Historical/current statistics are prepopulated; both production blocks
must preserve all earlier history and exact 123417/43991/60000ms budgets with
lastSample=null. Synthetic API delivery and added release permissions are absent.
This is a warm single-extension HTTP-header scope. Response-header conditions,
cache/SW, OOPIF, cold initialization and active accounting stay separate;
scenario 127 covers a separate warm multi-extension scope. Local Firefox 158/128 headless acceptance and headed hosted CI are
distinct; new Chromium native acceptance must come from its own CI.

## Independent extension precedence scenario 127

Chromium helper removal uses a native registry barrier. Before sending exactly
one Extensions.uninstall command, Extensions.getExtensions must identify the
owned helper by ID, source path, name, version and enabled state. Completion
requires that ID to disappear while every other unpacked registry entry stays
unchanged. A successful protocol reply alone is insufficient. A pending reply
from Chromium's post-uninstall data cleanup does not gate this observed state.
Registry reads share a five-second deadline; protocol failures propagate and
cleanup never replays an attempted uninstall. Lifecycle evidence retains the
before/after registry lists and response state at observation. The original
reinstall, DNR readbacks and all fifteen post-cleanup HTTP controls remain strict.

The production runtime is used without manifest or worker changes. Two generated
helper extensions have only DNR host access to loopback. Native install A/B,
uninstall/reinstall A, per-helper rule readbacks and three causal ruleset-disable
controls establish independent extension ownership. Reused numeric rule IDs
belong to different extensions; priorities 1 versus 100000 cannot override
cross-extension action precedence. Peer allow/allowAllRequests never cancels
another peer's block, and redirect/header conflict ownership is observed in both
sequential installation orders. Cleanup removes both helpers and all 15 URLs are
then fetched without peer interference before Basic/Daily production blocks.

Each run observes 30 case runs, 51 fetch attempts (12 blocked / 39 HTTP hits),
45 HTTP control documents and 3 native helper registrations. Exact budgets,
passive usage writes, original production rules and old/current statistics are
checked throughout. Owned-name/path/ID guards prevent the helper controller from
uninstalling the production extension. Temporary XPI installation is used in
Firefox. Chromium uses the pipe-backed persistent context and its required
--enable-unsafe-extension-debugging flag only for 127; no port fallback is used.
This warm invariant test does not assert native tab visibility or elapsed time.

Keep browser expectations separate: Chrome permits another extension's later
append after append. Pinned Firefox 128/158 ModifyHeadersBase requires identical
ruleManager for every later append; its native traces therefore retain only the
first modifying peer's append. Pinned sources also retain bug 1786059: extension
order is last RuleManager creation, not a proven restart-safe installation order.
Sequential install/reinstall is accepted here; cold/multi-extension restart and
Firefox DNR startup-cache issue 2006233 need separate tests.

## Current release and upgrade matrix

Scenario 90 checks production Whitelist validation, canonical duplicate rejection,
unrelated query text, native blocking and unchanged Focus path/port scope.
Inventory is **143 = 124 core + 16 lifecycle + 1 overdue + 2 upgrade**;
macOS smoke remains 24 per architecture.

Scenario 46 freezes its spent budget after native tab removal, DNR enforcement,
clearing the deadline and releasing the last foreground accounting owner. The
same 35-second deadline applies. Later snapshots and passive usage writes must
preserve whole seconds and millisecond remainders, with no rounding or tolerance.

The pre-cleanup native catalog check attaches only the listed extension worker
through a flattened session on the owned browser CDP endpoint. It retains the
module/context/native-i18n barriers and closes that connection before cleanup.
It does not change scenario retries, deadlines, production code or idle/cold
observers. Base4748399 passed both macOS architectures in its own CI.

The upgrade group retains 5.4.14 and targets actual 5.6.9 → 5.7.10.
The recent source is release commit `a34bc0cc203012a4b18d1740705f87b5e2b69a04`.
Both cases retain saved budgets, fresh Options readiness, the original Focus
session deadline and their Stop/completion-sound controls. Existing saved
Whitelist rows are not rewritten. See [preparation and acceptance](version-upgrade.md).

Scenario 91 checks the four-character minimum through the real worker and Options
editor, rejected-write atomicity, and continued use of saved short targets and budgets.

Scenarios 93–100 cover Pomodoro work/break transitions, Hardcore, automatic
continuation, stale actions, native overdue recovery, Free controls and restart.
Scenario 95 requires a persistent add-on installation on Firefox.

Scenarios 101–102 cover Main menu navigation, the 1200px layout cap, native
200% tab zoom, narrow translated forms and genuine toolbar popup sizing.

Scenario 117 uses an owned temporary runtime to delay successful native
storage results across a real background restart. It measures message-first,
navigation-first and same-task first actions, exact replies and retained
fragments/budgets. Only the temporary worker gains a first-import probe;
production runtime files and manifest permissions remain unchanged.

Scenario 117 explicitly requires `check_pro_expiry` (1440 minutes) and
`update_scheduled_rules` (1 minute), finite native `scheduledTime` values and
unique alarm names before the cold wake, while native storage is held and in
the final snapshot. Both periodic deadlines must stay equal to their pre-wake
values; the timing fence must match the observed inventory. An empty `getAll()`
is a failure and the test never creates or repairs alarms. The four worker
regressions exercise actual initialization handlers with modeled APIs: pending
setup shared by cold import/startup/browser-update, repeated active Hardcore
Focus initialization, repair of one missing alarm and isolated alarm-read
failure. These checks do not claim full-process restart, first-install Popup,
complete conditional-alarm inventory or physical device sleep/wake coverage.

Scenario 134 (`focus-restart-native.spec.mjs`) starts a two-minute manual
Hardcore session through the packaged Popup reader. It closes every extension
view before each of two normal full-process restarts, keeping an ordinary
loopback control tab. Read-only MV3 evaluations before UI check the original
session and deadline, paid credentials, native DNR conditions/actions, complete
periodic/conditional alarm inventory and exact inactive 123417/43991 ms budgets.
Active restoration is mandatory; a completed session cannot pass that phase.

Chromium's native ActivityLog stderr stream must observe the read-only alarm
inventory and one real `alarms.onAlarm` completion callback at the inherited
deadline. Natural completion restores Focus-only HTTP access, retains Basic
protection and increments statistics once. The second process restart checks
completed state before UI and no replay after readers reopen. No reseed,
reconcile, Stop, clock change, test alarm or application handler call repairs
the state after restart. CDP remains attached; this is not an idle-wake test.
The oracle checks the real compiler's Basic transition: reason returns to
`always` and the one remaining rule's native priority becomes 100. A production
factory/ranking control and negative priority control cover that distinction.
The new case has a fixed 210-second budget for two real Focus minutes, both
existing 8-second closed intervals and native setup/cleanup. The global 120s,
existing test deadlines and zero retries are unchanged. It runs in lifecycle;
the accepted macOS smoke inventory remains 24 per architecture.


Scenario 116 measures forty distinct custom redirects with real held HTTP
301/302 responses, a successful landing and a repeated-pair loop control.
Every native checkpoint and counter is checked; encoded fragments and
unrelated Daily Limit millisecond remainders must remain intact.

Scenario 118 delays selected actual native `tabs.onUpdated` completion callbacks
in an owned temporary runtime. It checks completion after an SPA fragment change,
a stale callback while a newer HTTP chain is loading, and JavaScript revisits
after completed web/blocked documents. Native arguments, production worker body
and manifest are preserved; exact counters, URL fragments and unrelated Daily
Limit millisecond budgets are required.

Scenario 119 repeats that strict protocol over native loopback HTTPS, including
real held TLS response headers, same-document fragments, stale completion and
post-block JavaScript revisits. The server records encryption and the negotiated
TLS version for every request. Firefox trusts a disposable fixture CA only in its
owned profile; Chromium permits only the ephemeral leaf's SPKI at launch. No global
certificate bypass, new production permission, deadline or retry is added.
The TLS fixture and its Node tests require OpenSSL; `BD_OPENSSL` selects the executable.

The R10 native HTTP-cache scenario (`warm-redirect-cache.spec.mjs`) covers 301
and 302 with Basic blocking and exhausted Daily Limits. Each case first proves
that a native link navigation reuses the actual cached redirect and HTML body:
server counts stay at one each, the body token is retained, and passive CDP
reports cache reuse. A new document and `pageshow.persisted === false` exclude
BFCache; Service Worker and prefetch responses are rejected. Activating the saved
profile must then block the cached source before its landing script executes,
with exactly one block and unchanged Daily Limit seconds and millisecond remainders.
Encoded URL fragments are checked on both allowed visits.

This scenario uses no Playwright request routes, which would disable HTTP cache.
Launch DNS rules map only its owned test hostname to a disposable loopback TLS
server and deny other DNS names. Trust is scoped to the ephemeral leaf's SPKI;
the existing route-based fixture and native prefetch fixture keep their coverage.
The response-stage scenario was introduced in 5.7.6 as a test-only change. Node fixture/oracle
checks do not establish native Chromium acceptance; this candidate needs fresh CI.

Scenario 121 (`frame-requests.spec.mjs`) records native `webRequest` document
types, frame IDs and parent IDs for a main document, direct iframe and nested
iframe. Three owned HTTP origins use different loopback ports and `no-store`
responses; native scripting IDs and DOM parent/child identities independently
check the request journal. Top-level controls exercise the middle and leaf
documents, then active Basic and exhausted Daily Limit rules must leave embedded
documents intact while blocking those top-level targets. URL fragments, parent
document identity, exact counters and 123417/43991/60000ms budgets are retained.

Read-only `webRequest` is added only to this scenario's disposable test manifest.
The product manifest and every other runtime byte, including the worker, remain
unchanged. No blocking listener, worker instrumentation or new product permission
is introduced. Existing scenario 46 remains the unmodified package acceptance.
This is HTTP/cross-origin-port coverage, not all cross-site/OOPIF, HTTPS, worker
subrequest or mobile variations. The test is in core; macOS smoke remains 24.
Local Firefox validation and Node/API-model checks do not replace fresh native
Chromium CI for this candidate.

Scenario 122 observes native request, webNavigation and tabs events while an
old document's real sendBeacon POST is held at an owned HTTP server. The same
tab navigates between 127.0.0.1 and 127.0.0.2, then changes history/hash without
reloading, then reaches a native Basic or exhausted Daily Limit blocked page.
Only after that page is complete does the server return the old POST's 204.
The raw late request remains owned by the old document and must leave the new
blocked document, counters and 123417/43991/60000ms budgets intact. API clocks
remain separate; no total cross-API event order is required. Native HTTP-document
IDs are required on Chrome106+/Firefox153+, while Firefox128 is independently
checked by native frame0, DOM tokens and performance.timeOrigin. Blocked-page
DOM is read directly, without scripting injection into extension pages. Firefox
correlates it with native commits; Chromium filters extension-scheme navigation
events, so no blocked-page native frame/document ID is fabricated.

Only the disposable test manifest adds read-only webRequest and webNavigation.
The release manifest, worker and all other runtime bytes stay unchanged;
scenario121 and ordinary-package46 remain unchanged. This covers the controlled
late network response, not every event interleaving, process swap, prerender,
OOPIF, Android or sleep/wake. The body is in core and Firefox128 compatibility;
macOS smoke remains24. Local headless results need their own headed CI.

Scenario 123 exercises static/dynamic/session DNR precedence with16 real HTTP
fetch cases in two enable/add orders. Each source wins with explicit priorities;
same-priority allow/block/redirect precedence is checked separately from the
same-action redirect tie. Firefox's documented session tie-break is checked;
Chromium may choose any matching redirect and no stable tie order is assumed.
Dynamic/session insertion arrays are reversed in the second phase.

Only the disposable manifest appends a static ruleset and its generated JSON.
All existing runtime files except that manifest are byte-identical, including
the worker; permissions are unchanged. The owned profile's minute reconcile
alarm is paused while manual fixture dynamic rules are installed, then restored
before ordinary production Basic/exhausted Daily Limit main-frame controls.
This isolates native XHR precedence from production synchronization; it is not a
cold-start or lifecycle test. The control document's encoded fragment/token/
timeOrigin and123417/43991/60000ms budgets stay exact. Fixture rules are removed,
original rulesets retained and the temporary package deleted. No feedback or
request-observer permission, fake clock or synthetic network response is used.
Old104/121/122 remain unchanged. Core includes123 in both engines and Firefox128
compatibility includes it; macOS smoke remains24. Base4748399 has its own green CI.

Scenario124 adds main-frame block/redirect arbitration:10 cases in forward and
reverse static/dynamic/session install orders. No allow rule masks these cases.
Every address first succeeds as XHR from an unmatched control document, then a
native link attempts that same main-frame target. Native request failures and
zero primary origin hits prove blocks; fresh HTML tokens, timeOrigin, source
and the exact encoded destination fragment prove redirects.

Every block also has a causal control: remove only its winning manual fixture
source, follow the same link from a fresh control document, require a redirect
from one remaining ruleset, then restore the exact native rule state. Firefox
correlates passive BiDi fetchError with the actual context/URL; NS_ERROR_ABORT
alone is insufficient. Chromium requires a native main-frame requestfailed
with ERR_BLOCKED_BY_CLIENT. Firefox's documented session tie is strict;
Chromium's equal-action/priority tie may select any matching source.

Only a disposable manifest/static resource differs from the ordinary package;
permissions and worker are unchanged. The owned minute reconcile alarm is
paused only for manual API fixtures and restored before ordinary Basic and
exhausted Daily Limit controls. Each snapshot and passive usage write preserves
123417/43991/60000ms exactly. Earlier123 and its helpers are unchanged.
Run `npx playwright test dnr-main-frame.spec.mjs` from e2e after native setup.
The new body belongs to core; macOS smoke stays24 and needs no scope reduction.
This is warm main-frame API acceptance, not cold startup, other extensions,
modifyHeaders, allowAllRequests, Android or suspend/resume. Its own CI is pending.

## macOS smoke CI

The workflow additionally runs 24 existing acceptance scenarios on Apple Silicon
and Intel macOS. Linux and both Mac jobs must pass the final `e2e` check.
See [browser setup, coverage and evidence limits](macos-smoke.md).

Run 46856494123 passed all 124 Linux scenarios and Intel macOS 24/24, including
a real APT mirror fallback. Apple Silicon completed 23/24: the third browser
launch in Skip/Undo obtained a worker session, but neither `Runtime.enable` nor
`Runtime.runIfWaitingForDebugger` replied before the setup deadline. The artifact
records no context, script-loaded event or catalog evaluation. This identifies
the stalled prerequisite; it does not establish Chromium's internal cause.

The native catalog prerequisite now permits one fresh transport to the same
worker only when the first attached channel has produced no worker reply or
event. Its bootstrap cutoff is at most 2.5 seconds, or one third of the remaining
setup time. The first socket must confirm disconnection before the second opens;
both use the original setup deadline. A partial native bootstrap keeps its full
budget. Protocol errors, destroyed contexts, evaluations and empty native bundles
remain failures. Recovery records both attempts and bounded packet metadata,
then applies the same native catalog and localized UI checks. No browser/worker
restart, page reload, dictionary substitution or scenario retry is added.
The workflow, APT installer, all scenario bodies and production runtime remain
unchanged.

Run [47312173808](https://github.com/MarkAlexI/blockSiteExtension/actions/runs/47312173808)
on `54916eb` confirms that this reconnect did not resolve every silent channel:
Apple Silicon passed 23/24, then scenario 25 timed out during its active-Focus
restart. Both attachments to the same exposed worker returned a session ID;
neither delivered a Runtime reply, execution context or script-loaded event.
Intel passed 24/24 and all Linux groups passed, including core 114/114 and
scenarios 129/130. This is not a recurrence of the scenario 130 URL typemap bug.

The catalog observer now records three bounded, read-only protocol probes on
each existing attachment. `Browser.getVersion` observes the browser root,
`Schema.getDomains` observes a browser-side handler on that worker session, and
`Target.getTargetInfo` observes whether the same target remains registered.
Chromium implements the worker's Schema handler before attaching its renderer;
a Schema reply therefore cannot prove that the worker runtime is ready.
See the pinned [worker handlers](https://chromium.googlesource.com/chromium/src/+/782af9cb30a53f54487e5d2e44738645a8ec457c/content/browser/devtools/service_worker_devtools_agent_host.cc)
and [renderer channel](https://chromium.googlesource.com/chromium/src/+/782af9cb30a53f54487e5d2e44738645a8ec457c/content/browser/devtools/devtools_renderer_channel.cc).

Probe replies and errors are diagnostic only: they cannot satisfy the native
catalog gate or count as renderer bootstrap progress. Missing or malformed probe
replies remain visible in the original failure snapshot. No probe starts or
restarts a worker, attaches a page, reloads a document, changes a deadline or
adds a third attempt. The existing native context/module/catalog assertions and
the 24/24 macOS gate remain required. Only bounded version/domain/owned-target
metadata is kept. This change improves diagnosis; it is not a verified fix for
the Apple Silicon timeout. The next own CI run is still required.

Run [52684553115](https://github.com/MarkAlexI/blockSiteExtension/actions/runs/52684553115)
on `2d36522` passed Intel 24/24 and all four Linux groups (upgrade 9/9),
but Apple Silicon passed 23/24: scenario 21, third launch. In both flattened
attachments the browser root and target still answered, while the renderer
sent no Runtime reply, context or module-loaded event. The worker target's
own listed WebSocket is now used for the single silent-channel replacement
instead of repeating the same flattened route. This is a transport recovery
candidate, not a proven Chromium fix. The first transport, confirmed close,
same owned worker, total setup deadline, native module/context/catalog checks,
localized UI and all scenario assertions still apply. The direct route does
not send a flattened session ID or browser-root probes. Diagnostics distinguish
both transport kinds. A second silent route still fails; no additional retry,
restart, artificial catalog or product change is permitted. Native acceptance
on the new tree (particularly arm64) remains required.

Run 41931618978 passed 24/24 on Apple Silicon and all four Linux groups. Intel
completed 23/24: the logout scenario clicked inside the still-opening Pro panel.
Pro actions now observe full expansion and settled animation before their single
native click. See the [CI evidence and limits](ci-follow-up-2026-11-05.md).

## Chromium worker activation candidate **5.5.10** (2026-11-03)

Kiwi 137 was observed with an old active/stopped worker and a new
installed/running worker waiting for activation. Closing all extension pages
allowed the new worker to activate and restored Options. The candidate registers
synchronous install/activate hooks for `skipWaiting()` and `clients.claim()`.
The normal extension installation, state migration and mutation handlers remain
in their existing paths. No new permissions are required.

The real worker entry is exercised by lifecycle API-model tests, including
pending promises, native receiver binding, unsupported APIs, rejection handling,
idle imports and preserved saved state. Scenario 67 now checks fresh Options
readiness before reloading the old tab, retaining Focus/Daily Limit/DNR checks.
Native CI and Kiwi update acceptance of this candidate are pending.
See [observed evidence, implementation and acceptance](worker-activation.md).

## 5.5.9 CI follow-up (2026-11-03)

The new upgrade rule-action control attempted editing during the intentionally
preserved active Focus session. Stop Focus through the real Popup first, then
wait for the native Options Focus lock to clear before clicking. Recovery
readiness and permission to edit during Focus are distinct conditions. Keep the
same update-preservation assertions, native clicks, deadlines and retry policy.

Firefox overdue acceptance now uses the already-tested Chromium observation:
alarm delivery and an inactive Focus session can precede completion of the queued
next-occurrence rearm. Require the future next alarm in the bounded observation,
with all preservation and no-replay assertions retained.

These are test-only corrections on 5.5.9. They do not fix or reproduce the reported
Android `rules_connection_timeout`; that report needs live worker registration
state from the affected browser. Native CI acceptance of this follow-up is pending.

## Options update investigation **5.5.9** (2026-11-03)

The real Kiwi update failure recurred on 5.5.8 and required a browser restart.
Detection worked; the native cause is not established. The independent recovery
panel can now copy a local, fixed-schema report without a worker or module
imports. One sanitized failure snapshot survives restart and is also included in
normal diagnostics. It contains stage states and fixed error codes, not saved
rules, hostnames, extension IDs, license values, raw messages or stacks.

Scenario 67 now verifies actual rendered rules and unlocked controls, reloads the
old Options tab if the browser retains it, and commits then restores a real rule
toggle. A browser-closed old tab is recorded explicitly, not counted as a retained
tab reload. Native CI for this extension of the scenario is pending.
See [diagnosis and device acceptance](options-update-recovery.md).

## Options recovery candidate **5.5.8** (2026-11-03)

Node/API-model tests reproduce an initial rules view blocked by unanswered
telemetry or Pro guidance. They exercise the real independent bootstrap guard,
missing module startup, unavailable extension APIs, stalled reads, empty-list
controls, read-only connection checks, stale refreshes and cleanup. They do not
reproduce the reported Chromium update failure in a native browser.

Native acceptance remains required: leave Options open during a real extension
update, reload it, open it again through Popup, and check rule rendering and a
normal edit. If the browser leaves the page unavailable, expect persistent
recovery feedback rather than an empty rules section. Reload is user initiated;
restart advice is a fallback, not a diagnosis of the browser's internal cause.
The recovery script must remain a separate classic script in the store package.

## Daily Limit mode retention candidate **5.5.7** (2026-11-03)

Node/API-model regressions reproduce loss of spent time on Daily Limit → Always
or Schedule → Daily Limit, and during startup/update while another mode is selected.
They cover retained counters, active-time boundaries, allowance changes, list moves,
storage-failure recovery, deletion and the local-day reset. Current native CI and
real-device acceptance of this candidate remain required.

Device acceptance: accumulate two minutes, switch modes several times, then set
a one-minute Daily Limit (already exhausted) and a ten-minute limit (two minutes
still spent). Restart while Always/Schedule is selected and switch back to Daily
Limit; the spent time must remain. Time spent in other modes must not accrue.

Manual Android feedback on 5.5.6 confirmed accurate foreground accounting,
inactive-Always conversion and no extra blank tabs. The browser build was not
recorded; this feedback does not establish acceptance of the new retention fix.

## Android Daily Limit candidate **5.5.6** (2026-11-03)

Node/API-model regressions cover an inactive Always rule changed to Daily Limit,
foreground page visibility boundaries, missing Android window-focus events,
and exclusion of hidden time. The injected observer is exercised in an isolated
VM; these checks do not establish native Android timing. Current native CI and
real-device acceptance remain required after applying this candidate.

On a real device, edit an inactive Always rule into Daily Limit, save it, return
to an already-open matching page and time two minutes with the screen on.
Check usage, then compare visible intervals around screen-off. A Daily Limit
rule saved with the older hidden disabled flag needs one Edit → Save.

## Native audio clock evidence (tests only, 2026-11-01)

[Run 41091275988](https://github.com/MarkAlexI/blockSiteExtension/actions/runs/41091275988)
passed 54 core scenarios and failed 68 at `audio_playback_timeout` after 2597 ms.
Unobserved cold preview 69 passed in 939 ms. The existing evidence shows offscreen
creation and no content activation, but does not contain the audio clock during
the failed playback. Post-cleanup PulseAudio output cannot establish its earlier
stream state. The native cause remains unconfirmed.

Scenario 68 now records CDP WebAudio context state and `currentTime` samples from
only its owned offscreen target. A running-context event starts bounded read-only
PulseAudio queries, including stream cork/latency details. The `focus-sound`
attachment contains `nativeAudioClock` and `inFlightAudioOutput`, with timestamps,
explicit diagnostic errors and dropped-record counts. Missing samples mean the
clock is unknown. A flat clock versus an advancing clock narrows the next
investigation; neither is proof of physical sound or delivery of `ended`.

The recorder does not evaluate content, resume audio, pause targets or change
autoplay. It can still affect timing through observation. Scenario 69 remains
the independent unobserved control. Runtime 5.5.5, playback deadlines, activation
checks, assertions and zero retries are unchanged. A new native CI run is required.

## Interrupted mutations and native DNR continuity (tests only, 2026-10-28)

Scenarios 70–72 add two owned-process SIGKILL/recovery checkpoints and real
HTTP main-frame navigation controls during edit, import and profile activation.
Inventory: **70 = 55 core + 13 lifecycle + 1 overdue + 1 upgrade**.
See [scope, controls and remaining acceptance](mutation-recovery.md).

## Native sound and installation setup correction (tests only, 2026-10-28)

Sound scenarios 68/69 use the owned native `noDefaults` connection and reject
ordinary framework contexts while retaining strict no-activation checks. Native
Load unpacked uses paced input, verifies dialog closure and records installation
stages/last metadata on failure. See [observed failures and acceptance limits](ci-harness-2026-10-28.md).

## DNR startup measurement (tests only, 2026-10-28)

Scenario 66 starts an independent main-frame DNR probe during browser restore.
It requires the first sampled request to be blocked before it reaches HTTP.
The probe records the network and browser timings alongside the first-reply
and Popup measurements. See [scope and evidence](dnr-readiness.md).

## Logger and DNR diagnostics 5.5.5

`npm run check` includes logger storage-failure and stale-read regressions,
bounded DNR failure-stage fingerprints, recovery, consent and durable deduplication.
These are controlled Node/API-model checks. Native browser acceptance and
storage-failure reproduction remain separate device checks.

## Native fixture preconditions (2026-10-30)

Sound scenarios 68/69 declare automatic `auto_toplevel` navigation rather than
CDP's default typed navigation. Readiness, activation reads and the first preview
stay on the `userGesture: false` channel. Real sticky activation still fails the
scenario; it is never cleared, emulated or ignored.
Only these two tests use `@native-no-activation` to omit DOM snapshot injection.
Screenshots, sources and the explicit activation timeline remain in evidence;
other test groups keep their normal DOM snapshots. Native CI must confirm the
observer-isolation change; the Node checks establish configuration and guards.

Before mutation scenarios 70/71 seed any data, their owned persistent installation
must survive one clean `Browser.close` (exit code 0, no signal) and a new process
with the same extension ID before the fault is prepared. The selected production write is then held and interrupted
with SIGKILL as before. There is no reinstall, reseed or graceful close at the
mutation interruption point. The baseline is attached to mutation evidence.

The follow-up to [run 41068342493](https://github.com/MarkAlexI/blockSiteExtension/actions/runs/41068342493)
also waits for this process's production startup permission checkpoint, committed
after initialization and usage pruning, before synthetic mutation data can be
seeded. A persisted migration flag and a live worker alone are insufficient.
This read-only fence applies only to preparation before seeding; SIGKILL recovery
and its original assertions remain unchanged.

That run passed cold preview 69 without content activation and remapped-write
SIGKILL recovery 71, but still failed 68 at `audio_playback_timeout`, 70 before
interruption with erased fixture budgets, and 52/35 with empty native i18n
bindings. The latter two now assert the real bundle explicitly and attach the
checkpoint; no dictionary, locale or UI result is substituted. Failure evidence
also compares worker i18n and records passive PulseAudio output queries for
sound, preview timing and the existing offscreen observation timeline.
These additions do not establish a fix for native i18n or audio playback.
The next native CI must verify the preseed fence and all original scenarios.

## Rule help and locales 5.5.4

Scenario 48 also exercises the native Popup help disclosure with Enter/Space and checks that its Settings action leaves Tab order when collapsed. Help starts collapsed on each new Popup. The Settings action uses the same navigation path as the header action.

## Focus sound timing 5.5.3

Scenarios 68 and 69 use fresh profiles to compare observed native playback with
a production preview that installs no Web Audio observer. Chromium navigation,
readiness and proof reads use the same native CDP channel with userGesture:false;
activation snapshots preserve the strict no-activation assertion. Firefox records
resume, native ended and close timing without replacing the original promises.
The new bounded runtime phase results distinguish resume/playback timeouts.

Current inventory: **67 = 55 core + 10 lifecycle + 1 overdue + 1 upgrade**.
This local patch has model/syntax verification; new hosted native acceptance is
required. See [sound timing and evidence](../docs/focus-sound.md#553-cold-audio-and-native-evidence).

## Focus sound 5.5.0

At 5.5.0, scenario 68 added native audio for activation-free preview, one trusted Listen
click and real-alarm completion. That release inventory: **66 = 54 core + 10 lifecycle + 1 overdue + 1 upgrade**.
See [behavior, verification limits and device acceptance](../docs/focus-sound.md).


## Native version update (tests only, 2026-10-26)

[Scenario 67](version-upgrade.md) updates the actual pinned 5.4.14 runtime to
the current package in the same native profile, preserving Focus, Pro, settings
and spent Daily Limit. Current inventory: **65 = 53 core + 10 lifecycle +
1 overdue + 1 upgrade**. Prepare the previous package before a complete local run:
`node e2e/prepare-upgrade-baseline.mjs` from the repository root.

## Lifecycle correction (tests only, 2026-10-26)

[CI evidence and verification](ci-lifecycle-2026-10-26.md) cover idle profile preparation,
CPU receipt batching, bounded failed-test cleanup, live EWMH readiness and complete
overdue-alarm observation. Runtime remains 5.4.15; that change covered **64 = 53 + 10 + 1**.

## CI readiness correction (tests only, 2026-10-26)

[Trace diagnosis and verification](ci-readiness-2026-10-26.md) cover the guarded Start/Stop transition and the owner-renewed CPU workload. Runtime version remains 5.4.15.

## Overdue timers and startup measurement (tests only)

[Scenario 65](overdue-alarms.md) covers real process pause and native overdue alarms.
[Scenario 66](startup-responsiveness.md) measures a full cold browser launch and native Popup under CPU pressure.
Runtime version remains 5.4.15.

## Blocking screens 5.4.15

[Scenario 64 and verification notes](blocking-pages.md) cover localized
blocking/redirect screens, pending/failed close requests, native keyboard retry,
real DNR navigation and safe fallback. That change covered **64 = 53 core + 10 lifecycle + 1 overdue**.


Цільова версія: **5.5.5**. Playwright: **1.62.1**, Node.js: **22+**.

CI виконує той самий набір у групах `core` (55), `lifecycle` (10), `overdue` (1) та `upgrade` (1).
Команди, спільний check `e2e` і межі перевірки описані в
[CI groups](ci-groups.md). Локальний `npm test` запускає всі 67 сценарії.

## Startup CDP setup correction (2026-10-23, tests only)

На `5e94460ed23fa9f653b4628107794e85782882db`
[run 39854297861](https://github.com/MarkAlexI/blockSiteExtension/actions/runs/39854297861)
має **48 passed / 1 failed**. Усі dialog scenarios пройшли. Startup restore
зупинився до seed/body на `tracing.start: Target page, context or browser has
been closed`. Таке саме setup failure було на 5.4.2 у
[run 39849590724](https://github.com/MarkAlexI/blockSiteExtension/actions/runs/39849590724).
Його artifact підтверджує успішний native installer, enabled unpacked extension,
локалізований Options title і keeper tab після HTTP cleanup. Діагностики процесу
в момент tracing failure немає; точну причину закриття цими даними не встановлено.

Installer раніше лишав CDP client підключеним під час HTTP cleanup його вкладок,
а scenario повторно використовував той самий context. Тепер короткий installer
client від'єднується до cleanup; scenario підключається після нього заново до
того самого owned process/profile. Зв'язок stale installer sessions із CI failure
лишається гіпотезою до нового headed run. Для `connectOverCDP`, `browser.close()`
від'єднує transport; тут не закривається context і не надсилається CDP `Browser.close`.
Обидва connections зберігають `noDefaults`/`isLocal`. Native setup diagnostics
тепер охоплює tracing/routes і додає stage, error та connection state.

Вісім Node protocol-model tests перевіряють межу між клієнтами, відмови без
повторної інсталяції та read-only restore. Локально: **1930/1930** root tests,
validator/contrast і реєстрація **49** E2E scenarios. Окремий реальний Chrome
Headless Shell smoke пройшов fresh connection/tracing, зберіг PID/profile cookie,
а read-only reconnect зберіг target IDs і document timeOrigin. Старий порядок
відхиляється protocol-model guard; саме CI failure локально не відтворено.
Це не виконання native GTK/startup restore scenario: фінальне приймання потребує
Linux headed CI. Runtime, версія 5.4.3, `update/update.js`, startup assertions,
timeouts та zero retries незмінні.

## Ітерація 5.3.29: повідомлення про збережені зміни

Popup, Options і Settings показують `ruleschangessavedpending`, якщо committed
mutation повертає `syncPending` або `dailyUsageSyncPending`. Rule Packs зберігає
лічильники й деталі результату разом із попередженням. Повторна мутація не
надсилається; persisted intent, password/revision guards і worker retry не змінені.
Додано 41 Node-регресію, включно з real production client/router/mutation/DNR
pipeline із контрольованою відмовою browser API та подальшим відновленням.
Це не native browser API execution. Native CI для 5.3.29 ще має пройти.
У browser smoke перевірити читабельність повідомлення в Popup і Settings та
звичайне підтвердження успіху без pending flags. Відмову DNR перевіряти лише
в ізольованому тестовому профілі.

## Ітерація 5.3.28: Focus Stop

Stop повертає явний pending status за відмови DNR, а Popup показує наявне
локалізоване повідомлення й оновлює збережений стан. Лічильник focus_stopped
рахує тільки збережений перехід активної сесії в неактивну. Додано 19 worker/UI
регресій для повторних Stop, природного завершення, scheduled occurrence,
помилок звітування, відновлення DNR та конкурентного Start.

E2E target автоматично читається з manifest.json і тепер дорівнює 5.3.28.
Підтверджено native CI для 5.3.28 (Chromium 45/45: https://github.com/MarkAlexI/blockSiteExtension/actions/runs/39152826832).

## Native installer correction (2026-10-14, tests only)

На `aa10457846a893b61470eda3feb11c905ea1bb90` [run 38547258363](https://github.com/MarkAlexI/blockSiteExtension/actions/runs/38547258363)
завершився з **44 passed / 1 failed**. Чотири попередні usage/DNR failures
більше не виникли. Startup scenario зупинився ще до свого тіла: вкладення
`native-cdp-setup-failure` містить `Unchecked runtime.lastError: No current drop data.`,
лише WebUI/blank targets і жодного worker чи Options установленого розширення.

Для revision Chromium `782af9cb30a53f54487e5d2e44738645a8ec457c`
[native developerPrivate](https://github.com/chromium/chromium/blob/782af9cb30a53f54487e5d2e44738645a8ec457c/chrome/browser/extensions/api/developer_private/developer_private_functions.cc)
читає `WebContents::GetDropData()`. [CDP Input](https://github.com/chromium/chromium/blob/782af9cb30a53f54487e5d2e44738645a8ec457c/content/browser/devtools/protocol/input_handler.cc)
доставляє drag data renderer-у й не реєструє цей native path. Старий Node
fixture помилково створював enabled extension record після synthetic drop.

Початкова одноразова інсталяція тепер натискає справжню WebUI кнопку
`Load unpacked`. Звичайний Linux/X11 GTK folder dialog отримує шлях CWS-package
через XTEST із уже встановленого `xdotool`. Перевіряються PID процесу,
однозначність діалогу, його English title та активне вікно перед кожним input.
Немає повторного натискання Open, fallback installer або keyboard input у
стороннє вікно. [GTK dialog Chromium](https://github.com/chromium/chromium/blob/782af9cb30a53f54487e5d2e44738645a8ec457c/ui/gtk/select_file_dialog_linux_gtk.cc)
використовує `SELECT_EXISTING_FOLDER` і штатну кнопку Open.

Window polling і installed metadata мають **спільний попередній 15-second
deadline**. Перевірка path/version/UNPACKED/ENABLED збережена. Відсутність X11,
XTEST або owned PID зупиняє setup; сценарій не пропускається. Dependencies
Linux workflow уже містять `xdotool`, `x11-utils` і Openbox.

Це підготовка isolated profile **до seed**. Обидва наступні relaunch, native
visibility, session markers, original document identity, DNR, foreground
budget і Hardcore Focus assertions лишаються незмінними. Runtime/manifest/
версія 5.3.27, restore switches, scenario count, retries і test timeout незмінні.
`native-persistent-install` додає evidence про dialog/PID/XTEST.

Перевірено локально: **1829/1829** root tests, validator, **30/30** focused
protocol/desktop-command model tests, syntax і 45-scenario registration.
Старий installer провалив контрольний model із фактичним CI `No current drop data`.
Це не виконання GTK/Chromium: local native browser blocker AF_UNIX EPERM лишається.
Фінальне приймання потребує нового Linux headed CI без retries/skips.

Текст коміту: `test(e2e): install persistent Chrome fixture through native folder dialog`.

## Ітерація 5.3.27: відновлення бюджету та DNR

На commit `6541e093e39486db29717b2f8481a5add187eb5f` Chromium E2E
run [38409496385](https://github.com/MarkAlexI/blockSiteExtension/actions/runs/38409496385)
завершився з 40 passed і 5 failed. Чотири перевірки мали правильний persisted
usage/journal, але застарілий або відсутній DNR. Окреме падіння native startup
сталося в installer metadata (`installed.id` був undefined).

Production-worker регресії відтворили пропущений DNR sync після install/update:
canonical rules не потребували user-visible migration, а внутрішнє recovery
денного бюджету вже змінило рішення про блокування. Canonical install/update
тепер завершується awaited DNR sync після usage, Focus та access normalization.
Видима міграція вже має попередній sync; startup і browser update мають власні
sync/integrity steps. Їхній tab cleanup не дублюється.

Playwright 1.62.1 перевіряє truthiness результату waitForFunction до очікування
Promise. Async predicate із першим порожнім getExtensionsInfo міг завершити
очікування зі false. Installer тепер очікує результат кожного справжнього
асинхронного WebUI read і перевіряє metadata, з тією ж межею 15 секунд.
Регресії перевіряють початкові порожні reads, відсутність повторного drop,
неправильні version/state та timeout навіть при завислому API read.

Наступний CI має виконати всі 45 існуючих Chromium сценаріїв із zero retries.
Пріоритет: durable-remap restart, mixed-v1 startup, date-line ABA, expired-day
reader recovery та native startup restore. Assertions і timeout цих сценаріїв
не змінені. Node regressions не замінюють native browser verification.

Джерело семантики poller:
[Playwright v1.62.1 frames.ts](https://github.com/microsoft/playwright/blob/v1.62.1/packages/playwright-core/src/server/frames.ts).

## Статус перевірки

Набір запускає реальний Chromium із завантаженим MV3-розширенням.
Оцінюйте результат для конкретного commit SHA у GitHub Actions та
`results.json`: Node suite, синтаксичні перевірки і `--list` не є E2E.
Помилка запуску браузера до scenario body не підтверджує поведінку розширення.

На `49e48d05aef932113c299fcc5a01598c50f2c52f`
[run 37970460255](https://github.com/MarkAlexI/blockSiteExtension/actions/runs/37970460255)
має **39 passed / 1 failed**, без retries; Extension CI успішний. Новий cold
message body пройшов повністю, включно з native callbacks, alarms, UI та
navigation. Єдине падіння — coherent Popup reader, `reader initial rows`,
до import/probe та assignment moves. Trace показує наявний Daily Limit span
із текстом `daily_limit_usage`. `native-i18n-final` підтверджує порожні native
`header`, `deletebtn`, `daily_limit_usage` в обох відкритих extension views,
хоча default catalog повертає HTTP 200 і містить правильні entries. Durable
usage 420/120, rules та Pro credentials збережено. Це повтор попереднього
localization failure, а не доказ втрати budget або некогерентного snapshot.

Harness закривав install Options після появи target, до завершення її першої
локалізації. [Chromium 151 SharedL10nMap](https://github.com/chromium/chromium/blob/151.0.7922.34/extensions/renderer/shared_l10n_map.cc)
синхронно отримує bundle і кешує відповідь, включно з порожньою. Зв'язок
передчасного закриття Options із порожньою відповіддю — **гіпотеза**: trace
починається після cleanup і не містить цього першого IPC. Fresh setup тепер
чекає реальний Options title, який production `t('header')` отримав із native
API; очікуване значення читається з установленого English catalog при
`--lang=en-US`. Це HTTP target observation, без renderer evaluation, shim,
reload або повторного запуску. Literal `header` одразу зупиняє setup із
помилкою; pending title має той самий 15-second deadline. Бар'єр не
застосовується до restored pages під час restart. Новий `installReady`
у `native-pages-before-cdp` зберігає native title та target ID.

Failed i18n diagnostics додатково зберігають `@@extension_id`, `@@ui_locale`
та `@@bidi_dir` до fetch. [Chromium disk loader](https://github.com/chromium/chromium/blob/151.0.7922.34/extensions/browser/l10n_file_util.cc)
залишає `@@extension_id` навіть при невдалому читанні catalog; повністю порожня
відповідь IPC/cache не має і цього ключа. Попередній artifact не містить цих
reserved values, тому конкретну гілку помилки ним не встановлено. Три HTTP
protocol-model regressions перевіряють pending, untranslated і unfinished
install title. Вони не є native Chromium E2E; усунення CI failure потребує
нового browser run. Runtime, версія, visible usage assertions і retries
незмінні.

На `05d5708c45c0cfbf4306a27fbd9e44c5f3889381`
[run 37946464789](https://github.com/MarkAlexI/blockSiteExtension/actions/runs/37946464789)
має **37 passed / 2 failed**, Extension CI успішний. Обидва alarm bodies
пройшли native unload/wake та cold-state poll, але зупинилися на помилковій
вимозі `event.count === 1`. У вкладеннях cold ActivityLog має 83/51 записи,
усі з raw `COUNT=0`, без parser errors. Native PID збережено, JS-маркер
зник, session sentinel залишився; три alarms доставлено в різному порядку.
[Chromium 151 Action](https://github.com/chromium/chromium/blob/151.0.7922.34/chrome/browser/extensions/activity_log/activity_actions.h)
починає `count_` з нуля; це поле обліковує merged database records.
Live `PrintForDebug` history тепер вимагає точний raw zero. Позитивні counts
1/2, missing/duplicate callbacks, неправильний timestamp і transient writes
залишаються помилками. Усі cold-history assertions пройшли replay обох
збережених CI-вкладень після виправлення; це не новий browser run.
UI/navigation частина після history ще потребує нового CI. Runtime,
версія, timeouts/retries і native parser незмінні.

На `e8a33f6b9cfb4313f5d00d6d4ec99482b512aff4`
[run 37942510361](https://github.com/MarkAlexI/blockSiteExtension/actions/runs/37942510361)
має **37 passed / 2 failed**, Extension CI успішний. Обидва нові alarm bodies
пройшли warm ActivityLog, UI Focus storage та DNR positive controls, але
зупинилися до idle unload: Chromium забороняє dynamic `import()` у service worker.
Fixture тепер імпортує встановлений production calendar у вже відкритому
Options Window, використовуючи його native Date/Intl і справжній storage API.
Перед idle ця сторінка закривається разом з іншими extension views.
Alarms, passive unload/wake observation, history та assertions збережені;
runtime і версія незмінні. Повне виконання двох bodies потребує нового CI.
Coherent Popup scenario цього разу пройшов; першопричину попередніх порожніх
native translations цим не встановлено.

На `f8ad68b0eaf180afd3202a93b2ba68d30944842c`
[run 37925397622](https://github.com/MarkAlexI/blockSiteExtension/actions/runs/37925397622)
має **36 passed / 3 failed**, Extension CI успішний. Обидва нові alarm bodies
зупинилися на warm ActivityLog control до Focus setup/idle; вкладення містять
нуль розпізнаних events. Parser помилково очікував basename, тоді як
[Chrome 151 logging source](https://github.com/chromium/chromium/blob/151.0.7922.34/base/logging.cc)
залишає `chrome/browser/extensions/activity_log/activity_log.cc` у prefix.
Виправлення приймає цей точний native шлях; усі positive controls, history,
idle/wake та assertions збережено. Raw stderr того запуску не було у вкладеннях,
тому виправлений parser ще потребує native підтвердження у новому CI.

Третє падіння — `reader initial rows` у coherent Popup scenario, до import.
Trace показує `<span class="rule-daily-limit-popup">daily_limit_usage</span>`
та інші буквальні translation keys; durable rules, credentials і 420/120
секунд збережені. Першопричину порожнього native message bundle не встановлено.
Failed teardown тепер зберігає `native-i18n-final`: native getMessage results,
UI language, фактичні default catalog entries та row text. `native-owner-final`
додає raw stderr/PID/targets для failed native tests і alarm observer tests.
Це діагностика після scenario; вона не змінює callbacks, не перезавантажує UI
та не послаблює перевірку видимих usage values. Runtime і версія незмінні.

На базі `1f2acfd1ee3d0e3dbe29083303a2e0e499c30892`
[run 37907288475](https://github.com/MarkAlexI/blockSiteExtension/actions/runs/37907288475)
підтвердив **37 passed**, Extension CI теж зелений. Два нові native alarm
batch сценарії нижче збільшують набір до **39**; їх виконання потребує нового CI.

База `ab4c1c65223c1fd9523c1967f15b0fe91dbecd6b`: [Chromium E2E run
37823365955](https://github.com/MarkAlexI/blockSiteExtension/actions/runs/37823365955),
перша спроба — **36 passed**. Новий idle-сценарій нижче додає 37-й тест;
цей попередній зелений результат не є його виконанням.

На `0ee99c9f3324fbdc3db04975d97dd87c7f476b09` [run 37830491885](https://github.com/MarkAlexI/blockSiteExtension/actions/runs/37830491885)
дав **36 passed, 1 failed**, без retries/skips. Новий idle/wake пройшов:
у `native-idle-wake` PID 8997 збережено, worker зник через 30 секунд і
прокинувся через 50, JS-маркер зник, `storage.session` sentinel збережено.
Єдине падіння — початковий seed day-boundary 35 після зайвого підготовчого
restart: migration marker уже існував, а seeded usage 120/840 став `{}`,
DNR — `[]`, до timezone transition. Trace підтверджує порядок marker → seed →
empty usage; Node-регресія з production startup і контрольованим API wait
відтворює втрату бюджету після seed за раннім marker.

Day-boundary тепер задає process TZ **першому fresh-install launch** через
`initialTimezone`. Date-line пара обирається один раз перед launch і та сама
пара використовується тілом тесту. Seed чекає наявний completed-install
Options barrier. Підготовчий restart прибрано; наступні recovery/ABA рестарти,
durable journal, usage assertions, native clock/visibility, UI/DNR і profile
identity збережені. Це зміна fixture; production runtime/version не змінені.

## Локальний запуск

З кореня Chromium-репозиторію, після застосування змін 5.3.20:

```sh
cd e2e
npm ci
npx playwright install chromium
npm test
```

Linux CI із відсутніми browser dependencies:

```sh
npx playwright install --with-deps chromium
xvfb-run -a npm test
```

Видимий браузер і HTML-звіт:

```sh
npm run test:headed
npm run report
```

Використовується Chromium, який встановлює Playwright, та окремий тимчасовий
профіль на кожен тест. Особистий браузер і профіль користувача не підключаються.
У restart-сценаріях використовується той самий тестовий профіль, після тесту
він видаляється. За замовчуванням набір використовує headed Chromium:
visibility/accounting потребує справжнього перемикання вкладок. На Linux
без desktop display запускайте через `xvfb-run -a npm test`, як у CI.
Visibility-сценарій позначений `@native-visibility`. Для нього Playwright
запускає окремий Chromium із новим тимчасовим профілем, а сторінками керує
`connectOverCDP({ noDefaults: true })` у default context. Focus emulation
тоді не вмикається; `document.visibilityState` і події лишаються нативними.
Loopback CDP доступний лише під час тесту; launch owner закриває браузер
і видаляє його профіль навіть після невдалого CDP-підключення.

Fresh install чекає справжню Options-вкладку, яку `onInstalled` створює
після `initializeExtension` та permission check. Раніший
`is_migrated_to_local` не є бар'єром перед seed usage. Native fresh launch
також чекає її перекладений title до закриття install view. На native visibility
launch/restart старі Options/Popup закриваються через loopback DevTools HTTP
до `connectOverCDP`, зі збереженням того самого профілю. Спочатку створюється
одна нова `about:blank`, потім закриваються всі старі page targets, включно
зі старою blank-вкладкою. Worker target та storage не змінюються.
`native-pages-before-cdp` зберігає targets, а `native-cdp-setup-failure` —
targets, PID, exit status та stderr. Timeout і retries набору не збільшені.

Persistent startup setup встановлює extension через справжній `Load unpacked`.
Запис `UNPACKED/ENABLED` підтверджує browser registration, але не завершення
`onInstalled`. Installer CDP client залишається підключеним до спостереження
Options із перекладеним title. Лише після цього він від'єднується; HTTP cleanup
починається після успішного disconnect, а сценарій отримує новий CDP client.
Очікування й cleanup використовують той самий deadline. Missing page або literal
`header` зупиняють setup, без повторної інсталяції, reload або ручного відкриття
Options. Restore path як і раніше не змінює початкові вкладки.

Цей порядок враховує те, що [Playwright 1.62.1 auto-attach](https://github.com/microsoft/playwright/blob/v1.62.1/packages/playwright-core/src/server/chromium/crBrowser.ts)
використовує `waitForDebuggerOnStart`, а [worker setup](https://github.com/microsoft/playwright/blob/v1.62.1/packages/playwright-core/src/server/chromium/crServiceWorker.ts)
асинхронно надсилає `Runtime.runIfWaitingForDebugger`. Це конкретна setup race,
яку перевіряють protocol-model regressions, але вони не доводять, що саме вона
спричинила попереднє native CI падіння. Для такого підтвердження потрібен новий
native run. `native-cdp-setup-failure` також зберігає installation receipt та
до 50 warning/error console messages інсталятора (до 4000 символів кожне),
щоб відрізнити незавершений setup від production initialization failure.

Options focus smoke вставляє URL справжньою командою browser input.
Capture listener перевіряє `isTrusted`, початковий URL focus і переходить
у друге поле в тому самому `input` event. Межа `<100 ms` зберігається;
per-character CDP calls і Node reads не витрачають це вікно. Подальший
ввід, перевірка focus після 150 ms та точних persisted полів лишаються.

За замовчуванням extension path — батьківська папка `e2e`. Для перевірки
**байтів store ZIP** розпакуйте `BlockDistraction-5.3.20-cws.zip` у звичайну папку та вкажіть її:

PowerShell:

```powershell
$env:BD_EXTENSION_PATH = 'E:\Work\BlockDistraction-5.3.20-cws'
npm test
```

Bash:

```sh
BD_EXTENSION_PATH=/absolute/path/BlockDistraction-5.3.20-cws npm test
```

Runner перевіряє manifest version. За замовчуванням `BD_EXPECTED_VERSION`
береться з `manifest.json` поточного checkout через `target-version.mjs`.
Для іншої версії пакета задайте override явно; це не означає автоматичної
сумісності набору з нею.

## GitHub Actions

`.github/workflows/e2e-chromium.yml` запускається для pull request і push
у `main`. Для ручного запуску: **Actions → Chromium extension E2E →
Run workflow**.

Workflow збирає CWS ZIP із tracked HEAD чинним `package:cws`, розпаковує його
та запускає тести на цьому пакеті. Зберігає HTML/JSON-звіти, screenshots,
final extension state і traces як workflow artifact на 14 днів.
Завантаження в CWS/Edge/AMO та deployment не виконує.

Linux setup використовує `install-linux-dependencies.mjs` і порядок дзеркал
образу GitHub. Кожна повна спроба має окремі індекси та кеш пакунків:
до 40 секунд на update та 100 секунд загалом на завантаження, включно
з PulseAudio. Повільна передача з постійним надходженням даних також
обмежена цим часом. Після помилки вибирається наступне дзеркало, максимум
дві спроби. Кеші спроб не змішуються; глобальні джерела образу не змінюються.
Signed-By, Suites і Components з Ubuntu source зберігаються. Приватний
main config читається після apt.conf.d образу: одна повторна спроба,
15 секунд connect/inactivity timeout, без перекладів індексів, обов'язкова
помилка за неповного update.

Повний набір відсутніх залежностей Playwright визначає команда
`install-deps --dry-run chromium` через симуляцію APT. Зберігаються Openbox,
x11-utils, xdotool і xclip для всіх груп та PulseAudio з попередньою
політикою рекомендованих пакетів для core/upgrade. Лише після завантаження
всіх пакунків починається `apt-get install --no-download`. Помилка цього
етапу зупиняє крок; окремого обриву чи повторного запуску dpkg немає.
Фінальна перевірка залежностей через Playwright обов'язкова. Загальний
бюджет setup 8 хвилин, строки job/scenario, desktop/audio controls і required
gates збережені. Робота нового setup на публічному runner ще потребує
власного CI; unit/command checks не замінюють його.

## Автоматичний idle unload → native alarm wake

`idle-native.spec.mjs` додає один Chromium-сценарій. Окремий запуск:

```sh
cd e2e
xvfb-run -a npm test -- idle-native.spec.mjs
```

У справжньому Popup reader у вкладці запускається хвилинна Focus Session.
Час початку обирається перед штатним хвилинним tick, щоб після нього лишилося
понад 45 секунд до completion alarm, а наступний minute alarm був пізніше.
Fresh-install license alarm спершу виконується з dummy-key HTTP mock.
Жоден production alarm не очищається та не переноситься.

Перед idle закриваються extension UI й усі сторінки, крім `about:blank`.
Зберігається trace, після чого **весь Playwright CDP transport від'єднується**;
native launch owner, PID, WS endpoint і профіль лишаються тими самими.
У detached проміжку runner лише читає `/json/list`: не виконує JS, extension
API, heartbeat, повідомлень, worker stop/start або browser restart.
Worker має зникнути після native idle window та бути відсутнім принаймні
секунду; нова активність має з'явитися на completion alarm, до конкуруючого
minute alarm. Немає сценарійних retries або fallback на forced stop.

Після спостережуваного wake runner під'єднується знову. JS-маркер має
зникнути, а native `storage.session` sentinel — зберегтися. Chromium може
повторно використати target ID: його зміна не є assertion. До відкриття UI
перевіряється **кінцеве** завершення Focus production alarm handler, зняття
cross-list DNR, збереження 840 секунд Daily Limit і порожнього journal.
Completion alarm має зникнути, хвилинний periodic alarm — залишитися.
Потім Options/Popup reader показують завершену сесію, spent rule блокує
навігацію з `daily_limit`, а неактивний профіль знову дозволений.

`native-idle-wake` містить PID, alarms, targets і часову історію HTTP samples;
trace охоплює ділянки до від'єднання та після під'єднання. Detached проміжок
навмисно без debugger trace. Окремий deadline 210 секунд враховує справжні
maintenance/Focus alarms; timeout та retries інших сценаріїв не змінені.
Провал до unload або пізній wake спершу аналізуйте за цією історією: це не
автоматичний доказ runtime-регресії.

Це eventual completion, не доказ відсутності короткого stale DNR між async
операціями. Сценарій не перевіряє crash між writes, OS suspend, Firefox event
page/Android, toolbar Popup чи байти встановленого магазинного пакета.
HTTP protocol-model тести з контрольованим clock не є native E2E.

Підстави для harness: [Chrome lifecycle](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle),
[Playwright connected Browser.close](https://playwright.dev/docs/api/class-browser#browser-close),
[Chromium live/stopped worker hosts](https://github.com/chromium/chromium/blob/main/content/browser/devtools/service_worker_devtools_manager.cc)
та [DevTools attachment](https://github.com/chromium/chromium/blob/main/content/browser/devtools/service_worker_devtools_agent_host.cc).
Історичне уточнення wOxxOm про Chrome 110 та idle timer:
[Chromium Extensions, 7 січня 2023](https://groups.google.com/a/chromium.org/g/chromium-extensions/c/_RxghHKGQ8s).

## Кілька native alarms після automatic idle unload

`alarm-batch-native.spec.mjs` додає два сценарії: завершення простроченого
хвилинного Focus без activation уже expired schedule та збереження новішої
трихвилинної ручної Hardcore-сесії після stale completion alarm. У другому
випадку поточна schedule occurrence має отримати один durable claim без
заміни ручного Focus.

Через справжній `chrome.alarms.create` призначається один timestamp для
`end_focus_session`, `start_scheduled_focus` і `update_scheduled_rules`.
Minute alarm залишається періодичним; у ручній сесії completion timestamp
є старим alarm fixture, ранішим за її справжній end. Порядок створення між
сценаріями різний. Assertion перевіряє три callbacks рівно один раз, але
не вимагає конкретної послідовності доставки.

Усі extension views закриваються. Після останнього setup API всі CDP clients
від'єднуються; лише HTTP `/json/list` спостерігає natural unload і wake.
Idle window, sustained absence, перший wake до сторонніх alarms, PID,
профіль, global/session sentinel перевіряються тим самим native harness.
Жодний worker listener чи production API не обгортається.

Тільки нові тести вмикають browser flags `enable-extension-activity-logging`,
`enable-extension-activity-log-testing`, `enable-logging=stderr` і
`vmodule=activity_log=1`. Node читає browser-side `ActivityLog::LogAction`
stream, включно з callbacks із service worker, без debugger attachment.
Позитивні контроли мусять побачити genuine warm license alarm, UI Focus
storage/DNR requests та native session fence перед detach. Відсутній,
malformed, aggregated чи переповнений log є помилкою; fallback на mock
або лише фінальний snapshot відсутній. Browser flags не додають heartbeat
і не змінюють idle timeout; фактичний unload залишається обов'язковим.

Activity log записує **API arguments**, а не успішні commits. Перевіряються
всі спостережувані Focus/claim/budget/DNR requests у cold інтервалі;
native storage/DNR, completion count та наступні alarms перевіряються
окремо до будь-якого UI/status/force-sync intent. Cold snapshot виконується
після reconnect до вже спостережуваного wake. Після цього Options/Popup
reader та справжня blocked/allowed navigation підтверджують стан; UI read
не має повторно активувати чи claim-ити occurrence. 840 секунд, journal,
rules/profiles/revisions і credentials зберігаються.

`native-alarm-batch` містить browser activity order, позитивні контроли та
cold state; `native-idle-wake` — lifecycle samples і identity. Артефакти
зберігаються також при падінні. Node protocol models перевіряють chunked
UTF-8 log, console lookalikes, malformed/overflow history, batch timing,
повторні deliveries, transient activation/overwrite/budget loss та DNR.

```sh
cd e2e
xvfb-run -a npm test -- alarm-batch-native.spec.mjs
```

Це automatic idle та genuine timers; OS sleep/resume і накопичення overdue
alarms під час сну лишаються окремою перевіркою. Усі 24 перестановки чотирьох
alarms, включно з Daily Limit deadline, покриті окремими production-module
API-model тестами. Runtime/source version 5.3.20 не змінено. Локальний
AF_UNIX preflight дає EPERM; native виконання нових Chromium сценаріїв тут
не підтверджено. Список із 39 тестів та Node check не замінюють цей CI.

Первинні джерела для browser-side observer:

- https://github.com/chromium/chromium/blob/main/chrome/common/chrome_switches.h
- https://github.com/chromium/chromium/blob/main/chrome/browser/extensions/activity_log/activity_log.cc
- https://github.com/chromium/chromium/blob/main/chrome/browser/extensions/activity_log/activity_actions.cc
- https://github.com/chromium/chromium/blob/main/extensions/renderer/ipc_message_sender.cc
- https://github.com/chromium/chromium/blob/main/extensions/renderer/api_activity_logger.cc
- https://github.com/chromium/chromium/blob/main/extensions/renderer/storage_area.cc
- https://github.com/w3c/webextensions/issues/1107

## Що перевіряється

| Сценарій | Спосіб дії та перевірки |
| --- | --- |
| Два Options додають правила | Native runtime callers у двох реальних сторінках; обидва UI, різні ID, actual DNR та blocked navigation |
| UI split спільного Daily Limit | Edit/Save; збереження 840 секунд, limit-reached UI, новий ID і кінцевий redirect |
| Конкурентні split/move до v1 migration | Два callers з однією revision: одна дія проходить, інша отримує `rules_state_changed`; після читання актуальної revision retry зберігає обидва бюджети, DNR і blocked navigation |
| UI delete/import | Delete та справжній file input change із JSON; синхронізація двох UI і блокування імпортованого URL |
| Journal після browser restart | Durable fixture перед recovery; clean close/relaunch того самого профілю, перенесений usage та actual navigation |
| Mixed v1 migration після restart | 840 legacy + 10 scoped → 840; більший scoped 900 збережено |
| Foreground deadline | UI-конфігурація; native visibility, реальний час та chrome.alarms, actual DNR і blocked reason |
| Background/resume | Native tab activation і document.visibilityState; 6 секунд hidden не враховуються, foreground продовжується |
| UI activation + Free action | Затримана mock HTTP verification; Free працює, paid відхиляється до commit, два UI оновлюються |
| UI logout без reload | Два Options; Free credentials, paid rejection, Basic UI add та actual navigation |
| Paid commit перед logout | Native storage event в іншому Options запускає logout після початку rule commit; збережений порядок і відповіді |
| Trusted Legacy після logout | Trusted installationDate fixture; advanced controls і Daily Limit add залишаються доступними |
| Тимчасова помилка verification | Mock HTTP 500; Pro зберігається, наступна paid action проходить |
| Payment suspension → manual recovery | Та сама збережена ліцензія; General лишається активним, cross-list Focus DNR відновлюється до відповіді, два Options стають Pro |
| Payment suspension → native alarm | Справжній `check_pro_expiry` alarm і HTTP mock; key, rules, profiles, settings збережено, інший профіль знову блокується |
| Readers: delete/import × 3 | Три послідовні цикли без retry сценарію: два Options і Popup, cleanup usage/journal, DNR і blocked navigation |
| Readers: concurrent/chained move | Два незалежні move, потім fresh move: прийняті й сторонній бюджети збережено; stale keys прибрано, усі три UI та DNR узгоджені |
| Readers: expired-day restart | Учорашній usage + pending remap; чистий restart, сьогоднішній нульовий бюджет, UI/DNR та облік нового foreground segment |
| Deferred DNR sync → native retry | Oversized fixture перевищує фактичний browser capacity; `syncPending=true` і Pro/key збережено; після виправлення fixture нативний `update_scheduled_rules` відновлює DNR |

## Календарний smoke (32–34)

`calendar.spec.mjs` додає три сценарії до повного CI-набору. Окремий запуск у Linux:

```sh
xvfb-run -a npm test -- calendar.spec.mjs
```

32 змінює процесний `TZ` з UTC на UTC+1 через чистий restart того самого
профілю: key та revision незмінні, absolute start інший. Старий Skip має
повернути `schedule_changed`, storage не змінюється, alarm переозброєно.
33 змінює UTC−12 на UTC+14: локальний occurrence key також змінюється.
Обидва сценарії перевіряють свіжий Skip через UI і його збереження після
наступного restart без повторного seed. Date, Date.now та WebExtension API
не підміняються; timezone і offset звіряються в Options та MV3 worker.

34 імпортує production `focusSchedule.js` у реальний браузер із процесним
`TZ=America/New_York`. Передає фіксовані instants як аргументи календарного
модуля: gap 02:30 пропускається, fold 01:30 має один key/start, handled і
skipped key ведуть на наступний тиждень. Це native Date/Intl integration,
а не очікування живого переходу DST чи перевірка доставки alarm під час DST.
Покриття процесного TZ наразі призначене для Linux CI; інші OS потребують
окремого підтвердження. Невідповідність timezone в будь-якому realm є падінням.

## Daily Limit day-boundary smoke (35–36)

Повний набір реєструє ще два persistent сценарії. Окремий Linux запуск із
каталогу `e2e`:

```sh
xvfb-run -a npm test -- day-boundary.spec.mjs
```

| ID | Native перевірка |
| --- | --- |
| 35 | Timezone змінюється, локальний day key залишається: journal одноразово переносить фактично накопичений foreground usage; exhausted budget і native DNR зберігаються після двох restart. |
| 36 | Date-line A-to-B-to-A: старі counters та journal з активним lastSample очищуються при зміні дня; новий foreground segment обліковується окремо; повернення до попереднього дня не відновлює жоден старий бюджет. |

В обох сценаріях Date/Intl перевіряються в Options і background. Один
disposable profile та storage marker переживають кожний restart без reseed.
Два Options і Popup reader показують committed assignments, точні budgets
та exhausted state; справжня navigation перевіряє DNR. Native recovery alarm
має бути відновлений. У 35 foreground segment завершено перед restart, тому
usage після recovery мусить збігтися точно; це не перевірка suspend активного
segment. У 36 збережений lastSample походить із фактичного активного segment.

Pending journal — durable post-commit fixture, записаний через native storage,
а не штучно індукований crash між production writes. Day key змінюється через
process TZ при clean restart, без Date override чи ручного виклику listener.
Жива північ, timezone change без restart, короткий suspend активного segment,
automatic idle unload і Android suspend/resume залишаються окремими кроками.

## Scheduled Focus expiry smoke (37–38)

Ці два persistent сценарії затримують **повернення** одного справжнього API
в background після його виконання. 37 утримує session read до durable claim;
38 утримує завершений claim write. Нативний Scheduled Focus alarm доставляється
у хвилинному occurrence; Date/Date.now/Intl та результати API не підміняються.
Тест чекає фактичного endTime, звільняє delivery і ставить незмінений save у
production transition queue як barrier завершення reconcile.

| ID | Обов’язкова перевірка |
| --- | --- |
| 37 | Після expiry немає handled key, жодної transient Focus activation чи Focus DNR; наступний occurrence має точний native alarm. |
| 38 | Claim уже збережений перед hold; після expiry немає transient Focus/DNR; той самий claim і schedule переживають restart профілю без reseed. |

Спостерігач записує storage write/commit, справжні storage.onChanged, native
DNR update arguments і rules після commit, доставлені alarms та час gate.
Позитивний контроль через ручний Focus start/stop мусить показати activation
обом спостерігачам до очищення history для основного сценарію. Перевіряється
вся history, а не лише фінальний eventually. Browser API errors лишаються
помилками; held delivery та observers відновлюються у finally.

Background heartbeat читає справжній storage під час контрольованого wait.
Це перевірка expiry всередині живого background, а не automatic idle unload,
OS suspend/resume, зміна timezone під час wait або Android. Restart чистий;
history стосується індукованого wait до закриття браузера. Після restart
перевіряються durable claim, schedule, Focus state, DNR, alarm і navigation.
Окремий timeout 240 секунд охоплює native запуск, до 75 секунд до start,
хвилинний occurrence та restart; retries вимкнено.

Окремий Linux запуск із каталогу `e2e`:

```sh
xvfb-run -a npm test -- scheduled-expiry.spec.mjs
```

## Межі набору

- Chrome APIs не замінюються doubles; завантажено справжній extension worker,
  сторінки Options, native storage, DNR, tabs, scripting та alarms.
- Частина сценаріїв взаємодіє через native runtime messages із двох Options;
  це браузерні integration scenarios, а не імітація одночасних фізичних кліків
  у двох UI. UI add/edit/delete/import/activation/logout також є окремо.
- Початкові rules/usage/credentials та pending journal — fixtures, записані
  через справжній Chrome storage у тестовому профілі. Journal-сценарій не
  індукує crash між двома production writes; restart — чистий browser close.
- HTTP-сторінки `*.bd-e2e.test` синтетичні й обслуговуються Playwright route.
  Native DNR та redirects браузера перевіряються на справжній навігації.
- Verification endpoint перехоплюється й повертає контрольовані відповіді;
  використовуються лише dummy credentials. Paddle, backend, реальна ліцензія,
  мережеві властивості production endpoint і фактичні покупки не тестуються.
- Clock, alarm emit та результати WebExtension APIs не підміняються.
  37–38 затримують доставку одного фактично завершеного API-виклику. Для deadline
  допускається до 75 секунд реального часу. Тест може виявити відмінності
  фактичної доставки alarm, visibility чи lifetime worker.
- H1 не вважається доведеним дефектом. Цей набір не містить artificial hook
  перед manager queue та не доводить відсутності всіх можливих гонок.
- Popup у reader-сценаріях — справжня `index.html` сторінка розширення у
  вкладці. Це не перевірка відкриття/закриття toolbar Popup браузером.
- Expired-day fixture не доводить живу північ. 35–36 додають process timezone
  restart із foreground usage/pending remap; live timezone change всередині
  pending API wait не покрита. 32–34 перевіряють календар Scheduled Focus.
- Firefox Desktop, Firefox Android, Edge/Kiwi Android і автоматична idle
  suspension/restart одного worker цим набором не покриті.

Після виконаного запуску оцінюйте JSON/HTML report. Падіння до scenario body
означає помилку запуску середовища; проходження scenario body підтверджується
лише реальним браузерним запуском. Retry вимкнено; падіння не приховується
повтором. У 5.3.20 виправлено відкладений autofocus у Options і застарілі
refresh/callback вставлення рядків у Popup.

Deferred-sync сценарій перевіряє реальний browser capacity через oversized
fixture, а не всі можливі API rejection чи OS failure. Ані DNR methods, ані
alarm delivery не замінено doubles. Наступний retry — фактичний native alarm,
запланований у тимчасовому профілі, без виклику production listener вручну.

## Артефакти й діагностика

`test-results/` — traces, screenshots та final state; `playwright-report/` —
HTML; `results.json` — машинний report. Після restart зберігаються traces до
і після нього. Для іншого місця результатів доступні `BD_E2E_RESULTS`,
`BD_E2E_HTML` і `BD_E2E_JSON`.

У Chromium focus emulation утримує visibility capture handle окремого
CDP-сеансу. `enabled:false` у другому сеансі не звільняє handle Playwright;
тому visibility-сценарій використовує documented `noDefaults` від початку.
Інші сценарії працюють через звичайний `launchPersistentContext`.
Delete/import чекає usage cleanup окремим bounded poll: rules та DNR можуть
оновитися до завершення post-commit cleanup. Умова порожнього usage збережена.
Screenshots Options знімаються після завершення сценарію, з активацією
кожної вкладки. Помилки збирання діагностики записуються в `diagnostic-errors`
та annotation; вони не переривають спробу зберегти trace і не підміняють
результат assertions сценарію. Browser close errors залишаються помилками.

Офіційні інструкції:

- https://playwright.dev/docs/chrome-extensions
- https://playwright.dev/docs/service-workers
- https://playwright.dev/docs/ci-intro
- https://playwright.dev/docs/api/class-browsertype#browser-type-connect-over-cdp-option-no-defaults


## Перші content messages після native worker idle unload

`cold-message-native.spec.mjs` додає один сценарій: увесь native набір тепер
містить 40 тестів у 12 файлах. Node 22 потрібен для page-only CDP WebSocket;
workflow уже використовує Node 22. Root module checks лишаються сумісні з Node 20.


Durable fixture: Daily Limit 21 із 840 seconds, правило 22 у неактивному Study,
ручна 10-minute Hardcore Focus через справжній Popup reader UI, disabled
Scheduled Focus revision 7 та явно збережені ненульові generation/rule/list
revisions. Metadata і schedule записано справжнім storage.local API; це fixture,
а не імпорт або crash між writes. Production runtime і version 5.3.20 незмінні.

Після справжнього minute tick залишено лише HTTP producer із content script,
інжектованим native scripting.executeScript. Він не викликає runtime API до
явного trigger. Сценарій спочатку підтверджує automatic unload із native default
idle interval та sustained stopped/absent стан щонайменше 1 second. Жодного
readiness ping, reload, terminate або примусового restart перед cold request.

П’ять повідомлень надсилаються одним synchronous burst, без await між sends,
таймера або retry: check_pro_status, focus_schedule_get, валідний rename Study,
rename Work із застарілою generation, rename Work із застарілою list revision.
Усі перші callbacks мають завершитись до кожного native alarm. Перевіряються
саме початкові packets: paid true, schedule config/revision 7, повні rules/list
дані й успішний валідний intent, точний rules_state_changed для обох stale
intents. Пізніший правильний state не може виправити неправильну першу відповідь.

До відкриття читачів cold storage/DNR мають зберегти Focus, 840 seconds, порожній
journal, generation/rule revisions і всі незмінені list revisions. Лише rename
Study змінює name та його revision. JS global sentinel губиться, native session
sentinel і той самий process/profile зберігаються. Потім reopened Options/Popup
reader та реальна навігація перевіряють чинний Focus і exhausted budget. Це reader
у вкладці; справжній toolbar Popup покрито іншими сценаріями.

Node controls відхиляють pinned background, early/competing wake, відсутній
producer, погані first replies, прийняті stale intents і retry. Окремі два
production-worker тести (із контрольованими storage API waits) надсилають перший
burst без warm-up intent і під час утриманого startup; listener мусить лишити
канал відкритим, не відповідати default state до read completion і повернути
правильні дані. Це production modules із model APIs, не native browser proof.

Native cold wake перевіряє повторний module/context startup від message після
idle, а не browser runtime.onStartup overlap, install/reload registration gap,
OS suspend/resume, Android/macOS або весь проміжний state history. Для browser
onStartup overlap окремо наведено контрольований production-module тест. Додані
сценарії не підміняють Date, API results або browser alarm delivery; retries 0.

Від’єднано всі Playwright/CDP transports. HTTP /json/list пасивно підтверджує
worker absence; далі єдиний page-only WebSocket виконує Runtime.evaluate у вже
існуючому HTTP producer. Browser/worker CDP під’єднуються лише після всіх п’яти
first replies. Native ActivityLog підтверджує рівно п’ять runtime.onMessage
записів після початку cold observation із точними sender extension ID та URL
producer. Chromium логування messaging не містить payload/token/request ID:
їх перевіряють початкові content packets. Перевіряється відсутність alarm
callbacks перед першою message-подією за native sequence, навіть якщо stderr
доставлено пізніше, та у спостережуваному cold interval до завершення replies.
Межа історії — native запис уже наявного session sentinel перед detach, а не
час отримання stderr у Node; запізнілі warm записи не стають cold подіями.
Raw log не є доказом storage/DNR commit, які перевіряються окремим native read.
Повний scoped ActivityLog додається до cold-first-responses-and-state також
при падінні ActivityLog assertion, незалежно від обрізаного stderr tail.

На цей сценарій відведено 210 seconds: fresh install maintenance, справжній
minute tick, native idle, first replies і readers. Existing deadlines не змінено.
Діагностика: before-cold-message-trace, native-cold-message,
cold-first-responses-and-state та native-owner-final.

```sh
cd e2e
xvfb-run -a npm test -- cold-message-native.spec.mjs
```

Офіційна вимога synchronous listener registration:
https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/events


## Два native вікна та перенесення вкладки (44)

База `047c1e474c8839d2f4d6ee52e4981de9542c91bf` має успішний повний native CI: 40/40.
Цей патч додає один сценарій: новий список містить **41 tests**; кількість
не дорівнює найбільшому ID. Додавання до списку не є native виконанням.

Дві вкладки можуть бути `active` одночасно в різних нормальних вікнах.
У headed Firefox 158.0b2 обидва їх документи також `visible`, хоча лише
один має document/window focus. На незміненому Firefox tracker фонове
завантаження B durably змінює власника segment з A на B при незмінному
фокусі A. Tracker тепер запитує поточну active вкладку через
`lastFocusedWindow: true`; event hint зберігає свій URL лише коли
збігаються і `tabId`, і `windowId` поточної вкладки. Це виправлення
підтвердженого Firefox runtime failure; аналогічна гілка Chromium має
production-module regressions і потребує свого native CI.

Сценарій використовує справжні `windows.create({tabId, focused:false})`,
`windows.update({focused:true})`, `tabs.move`, `tabs.update`, native Date,
visibility, alarms, storage і DNR. Вкладки спостерігаються за native ID
через `scripting.executeScript`, без припущення про збереження CDP/BiDi
page context після перенесення. Перевіряються реальні onDetached/onAttached
з тим самим tabId, обидва windowId та справжні onUpdated completions.

У трьох стабільних фазах фонове завантаження відбувається після 2.2 секунди
реального foreground часу. Кожний спостережуваний durable usage write
зберігає foreground owner і точний budget іншого вікна. Позитивний контроль
вимагає приросту foreground usage, видимого unfocused документа в іншому
вікні та незмінного реального фокусу. Приріст обмежений одним elapsed
timeline; історія ніколи не зменшує counters. Модельні fault controls
відхиляють transient wrong owner навіть при правильному фінальному стані,
inactive charge, дублювання часу й втрату budget.

Після native deadline вичерпана вкладка A закривається production cleanup,
обидва вікна залишаються відкритими, а B не втрачає budget. Options та
Popup **reader у вкладці** показують точні persisted usage/minutes. Нова
навігація A справді отримує `blocked.html?reason=daily_limit`, B залишається
дозволеною. Це не додаткове покриття toolbar Popup.

Linux/Xvfb потребує нормального window manager: використовуємо наявний
або власний Openbox, який завершується після тесту. Headless не проходить
передумову native focus. Перехід фокусу може містити WINDOW_ID_NONE,
тому вимірювана фаза починається після native focus/state та 200 ms без
нових спостережуваних подій; після background load також чекаємо його
реальний completion і завершення спостережуваних writes. Ці бар'єри не
перезапускають сценарій і не виправляють runtime стан. Історія охоплює
доставлені listener callbacks, не всі можливі внутрішні interleavings
браузера. Таймаути попередніх сценаріїв і retries незмінні.

Підтверджені межі: два normal windows на Linux, без session restore,
OS suspend/resume, browser-to-other-app focus, minimized windows, live
midnight або idle worker unload. Firefox macOS/Android та native Edge
цим не перевірені.

```bash
xvfb-run -a npx playwright test multi-window-native.spec.mjs
```


## Native window-focus recovery та release 5.3.21

На `cf74c3bd05f9a18020ec0a0012e2553fedf4fbc3`
[run 37993856473](https://github.com/MarkAlexI/blockSiteExtension/actions/runs/37993856473)
має **40 passed / 1 failed**, retries 0. Падає лише новий native сценарій
двох вікон після першої успішної фази: A витрачає 2 секунди, B не
витрачає нічого. Native history далі має focus B → WINDOW_ID_NONE.
Production worker записує segment B і за 1 ms очищає його; фінальний
native snapshot через 15 секунд має B window/document focus, visible
document та порожні assignmentKeys. Отримано повні job logs, native
multi-window/owner/state вкладення та browser trace. Fresh install, CDP
і native localization пройшли; це не launch/setup blocker.

WINDOW_ID_NONE handler тепер читає поточні `windows.getAll()` flags.
Якщо браузерне вікно сфокусоване, tracker resamples поточну вкладку;
якщо жодне не сфокусоване або query впав, pause і deadline cleanup
зберігаються. Sequence fence відхиляє відповідь цього query, якщо під
час очікування вже надійшла новіша focus подія. API callbacks не
підміняються, немає polling/debounce/retry або corrective E2E intent.

П'ять worker regressions використовують production worker і контрольовані
API replies: NONE після gain без transient pause; справжня втрата фокусу
при visible документах; запізнілі NONE replies після нового gain та
нової loss; query failure. Перша регресія червона на незміненому worker
цієї бази й зелена з виправленням. Native сценарій, його assertions та
timeouts незмінні; список залишається 41 test у 13 файлах.

Версія узгоджена як SemVer patch **5.3.21** у manifest/version_name, package,
source badge, changelog та поточній E2E цілі. `target-version.mjs` читає
manifest і автоматично дає новий default. Старі докази прив'язані до
початкових SHA/version. Local AF_UNIX EPERM заважає native Chromium запуску,
тому виправлення потребує повторного реального CI; model green не є
Chromium native green. Причину незвичного browser callback order
артефакти не встановлюють, і workaround для конкретного WM не додається.


## Native undo-close tab (45), release 5.3.22

Поточна закомічена база `5baa9fe79f17a2e44e6f8319b74de9d8980bc7ea`,
[run 37998704774](https://github.com/MarkAlexI/blockSiteExtension/actions/runs/37998704774),
має **41 native passed** на 5.3.21. Цей доказ не переноситься на 5.3.22.

Новий Linux/X11 сценарій використовує XTEST через `xdotool`: справжні
Ctrl+W та Ctrl+Shift+T. Перед вводом desktop title має містити унікальний
nonce вибраного fixture document, а active window перевіряється повторно.
Відновлення не викликає tabs.create, sessions API або corrective intent.
Єдина runtime reconciliation — початкова підготовка fixture.

Перевірки: новий native tab ID та document timeOrigin, один observed created
event; spent budget не зникає в жодному observed storage write; вкладка
не витрачає budget, поки закрита; foreground відновлюється; сумарний usage
не перевищує одну native elapsed timeline. Deadline відповідає збереженому
budget, реально завершує його, встановлює DNR і закриває restored tab.
Options/Popup reader показують точний остаточний usage; exhausted навігація
блокується, друге правило залишається allowed, revisions/Focus не змінюються.
Popup тут — reader tab, не додаткова toolbar-перевірка.

Це undo-close у тому самому browser process, **не startup session restore**,
OS sleep, mobile чи macOS/Windows. `nativeTabShortcutBackend` перевіряє
Linux DISPLAY, xdotool та XTEST до launch/body; backend failure — setup
blocker. Native API delivery/час/foreground не підміняються. Keyboard
delivery виконується один раз без retries. Unit protocol models перевіряють
відмову на чужому desktop title, зміні active window та недоступному backend;
вони не є доказом native browser restore.

CI встановлює xdotool поряд з Openbox/x11-utils. Native список після патча
має 42 tests; повний 5.3.22 CI залишається потрібним.

```bash
xvfb-run -a npx playwright test session-restore-native.spec.mjs
```


## Unchanged license verification during Daily Limit cleanup, release 5.3.23

Actual [run 38037081263](https://github.com/MarkAlexI/blockSiteExtension/actions/runs/38037081263)
на `6b36134dd3399cf7abef723e530aa6ced229c5ac` завершився **41/42**.
Новий native undo-close (45) пройшов. Двовіконний сценарій (44) досяг
usage 60 і DNR `[21]`, але виснажена вкладка залишилася відкритою.
Job log, native-multi-window attachment та browser trace отримано.
Trace фіксує verification response `{"isPro":true}` одночасно з crossing 60.

Production worker безумовно інвалідовував blocking decision перед
оновленням Pro. Якщо credentials не змінилися, storage event не забезпечував
новий DNR drain: поточний guarded cleanup скасовувався після застосування DNR.
Три контрольовані API-wait регресії відтворюють це для Pro/Free/Legacy.
Виправлення зберігає ранню інвалідацію, коли `isPro` справді змінюється;
інші credential changes і далі інвалідовуються через storage.onChanged.
Незмінне підтвердження доступу не додає нових запитів sync чи сканувань вкладок.

Worker model порівнює storage values структурно: перестановка object keys
не створює уявного event. Ідентичні credentials і відсутність credential event
є явними передумовами регресій. Це production modules із контрольованим API
reply, не заміна реального native CI. Firefox може доставляти onChanged без
зміни значення; Chromium-падіння не доводить аналогічну Firefox-регресію.

Runtime змінено, тому manifest/version_name, package і source metadata
узгоджено на patch **5.3.23**. Native suite залишається 42 tests;
assertions/timeouts/retries не змінено. Local AF_UNIX EPERM у цьому хості
блокує Chromium launch, тому підтвердження виправлення потрібне в новому CI.


## Native nested frames (46), test-only addition at 5.3.23

A genuine HTTP parent embeds a Basic-blocked cross-origin document, which in
turn embeds a Daily Limit document. Native `scripting.executeScript` results
prove three distinct frame IDs, main frame 0, actual document URLs, DOM parent
relationships and parent referrer origins. Child result order and specific
child IDs are browser-dependent. Default referrer policy is retained; full
cross-origin referrer paths are not required.

A real child navigation preserves its frame ID and the parent's document.
Initial load, child navigation and a parent reload preserve usage 40 in every
observed usage write and the final snapshot, without a foreground deadline.
The identical Daily Limit URL then becomes top-level: real foreground time is
charged, its native deadline alarm is observed, DNR installs the exhausted rule
and cleanup removes the top-level tab. No corrective intent, synthetic event,
Date shim, alarm override or API hold is used after initial fixture reconciliation.
With Basic and exhausted Daily Limit DNR active, all three embedded HTTP
documents still load, while the two top-level navigations reach blocked.html
with exact reasons. The parent survives, usage and revisions are retained,
and Options/Popup readers show the exhausted budget. Popup is a reader tab.

This checks DNR main/sub-frame behavior and tab accounting, not
`webRequest.type`, `webRequest.parentFrameId`, worker idle, OS sleep, startup
session restore, minimum versions, mobile, macOS or native Edge. Production
modules, permissions, version, existing assertions, deadlines and retries are
unchanged. This new deadline phase starts with 20 seconds remaining and has
its own 35-second observation bound, as in the existing native window coverage.
The only additional HTTP responses are local synthetic documents.

Native list after scenario 46: **43 scenarios**; listing is not execution.

```bash
cd e2e
npx playwright test frames-native.spec.mjs --headed
```

## Pro feedback geometry (scenario 47)

The native Options scenario opens Pro, switches the fixture through Pro and Free and broadcasts the status from the actual background context. It then rejects one native verification request through the existing isolated HTTP fixture and checks message geometry in 340 px and 640 px Pro columns. A MutationObserver and every rendered animation frame retain the full observed history; a later successful layout cannot erase an earlier clipped message. Rules, usage, credentials, retry input and collapsed/inert state are also checked. Firefox grants its real authentication-info consent first. Column resizing is a desktop layout check, not Firefox Android or a mobile platform run.

## Native startup session restore (scenario 48, Chromium)

Prepared against `41c13b6c543e603c0c3099ad741797b4e949079c` on 2026-10-13.
The original scenario was introduced on 5.3.25 with tests-only changes.
The 5.3.26 correction and native acceptance status are recorded below.

This is a clean whole-browser process replacement using the same disposable
profile, rather than undo-close, a worker restart or an induced crash.
The harness sends the native `Browser.close` command before closing any
context, observes exit code 0 without a signal, waits eight seconds with no
browser process, then launches with `--restore-last-session` and no startup URL.
The dedicated restore path preserves all original targets before CDP attaches;
the existing fresh-install barrier and other restart cleanup paths stay intact.

The first phase restores the original selected and background HTTP tabs.
The selected document has a new time origin and server-issued identity.
A real loopback server remains available before the driver attaches, with
native Chromium DNS mapping for the three fixture domains and `no-store`
responses. The document identity is tied to its actual HTTP request after
relaunch, not a recreated tab or driver-fulfilled restoration.
Daily budgets cannot reset, charge the closed-browser interval, spend the
background budget or count post-startup foreground twice. The actual deadline,
native DNR, stored credentials, rules and revisions are checked.

The second phase starts a real ten-minute Hardcore Focus through Popup UI.
An unruled HTTP document is kept across a second native process replacement.
Focus must retain the exact original end time, its native completion alarm,
budget, DNR and Options/Popup state. Actual navigation still redirects with
`reason=focus`. There is no seed, list activation, focus correction or
corrective reconciliation between relaunch and the startup observations.
The durable local marker survives; worker global and storage.session markers
do not. Each quit gets a distinct trace, and both phases are attached as
`native-startup-session-restore` JSON evidence.

Before CDP routing is installed, the production license hostname is mapped
to DNS failure only for this dedicated scenario; later verification uses the
existing mock route. No real license or purchase is involved.

Local preparation: full root suite **1797/1797**, extension validation and
focused helpers **18/18**. The new native list contains **45 tests in 17 files**;
listing is not execution. Local native execution is blocked by AF_UNIX
`EPERM`; new browser-scenario acceptance is pending the owner's CI.
Timeouts, retries and existing assertions are not weakened. CI must retain a
headed desktop and the existing window manager. Firefox parity is a subsequent
iteration after this Chromium scenario is exercised.

This does not prove crash recovery, OS sleep, live midnight/DST, first-message
registration races, every intermediate startup commit, mobile/macOS/Edge, or
bytes of an installed signed store package.

```bash
cd e2e
npx playwright test startup-restore-native.spec.mjs --headed
```

Commit subject:

```text
test(e2e): cover native Chromium startup session restore
```


## Startup correction 5.3.26 (2026-10-13)

Base: `e37de37801648479d50f524634c4f5db78d5abb8`. Chromium run
`38396728533` completed with 44 passed and one startup failure. Original HTTP
URLs and new document identities survived a normal process exit, but the
command-line extension load fired a fresh install and opened Options. Spent
foreground usage changed from 40 to 51 seconds across an 8007 ms interval
without a browser. Native storage dictionary order also invented a schema
migration and replaced unchanged rule revisions.

The worker now checks `storage.session.dailyLimitSession` before every elapsed
sample. A new browser lifetime discards the old foreground segment while
keeping spent counters and durable remaps. Worker replacement in the same
browser retains its marker and its accounting segment. Boundary persistence
precedes the session marker so a failed write cannot revive stale accounting.
Firefox shares these runtime changes; its 113/114 fallback clears only the
old segment on the explicit queued onStartup event. Native Firefox startup
restoration is still a separate scenario.

The 5.3.26 Chromium startup fixture omitted both `--load-extension` and
`--disable-extensions-except`, enabled Developer mode and attempted a directory
drop in `chrome://extensions` before seeding. The later CI run above proved
that CDP drag lacked native DropData; the current fixture uses the ordinary
Load unpacked folder dialog instead. The CDP `Extensions.loadUnpacked`
method is not used: Chromium clears CDP-installed registrations on restart.
Later launches rely solely on the same profile's saved installation. There is
no profile-file editing, reload, new tab, focus correction or runtime intent
between either relaunch and its observations.

Dictionary field order alone can no longer trigger rules/usage migration.
The dedicated Focus phase requires a null foreground segment after relaunch,
unchanged budgets and the exact original Focus deadline. Nonempty foreground
assignment keys, native visibility/focus, restored document identity, DNR and
single-charge accounting assertions are retained. Failed polling now attaches
its final read-only snapshot. Retries and deadlines remain unchanged.

Local checks: Chromium 1814/1814 and Firefox 1810/1810 root tests, validators,
plus expected failing controls with the old accounting/migration code. The
Chromium list still contains 45 native tests in 17 files. Native execution is
blocked locally by AF_UNIX EPERM. The directory-drop installer and the full
startup scenario require the owner's next headed CI run; these root results
are not native acceptance or proof of signed-store installation.

## A11Y-02 / 5.4.1: сценарій 48

`npm test -- accessibility.spec.mjs` перевіряє нативні Enter/Space/Tab/Shift+Tab у семи секціях,
виключення hidden-панелей із Tab, збереження чернетки після згортання,
accessible names списків і фокус кнопки прокручування. Сценарій не змінює
збережені правила. Для Chromium тут перевірено Blink-рендеринг; native
запуск блокується до тіла тесту через ProcessSingleton socket. Firefox 153
із тимчасовим встановленням пройшов до підвищення релізної версії (5.4.0 + A11Y-02).
Native E2E для фінальних метаданих 5.4.1 ще має пройти CI. Подробиці — `docs/accessibility-roadmap.md`.

## Парольний діалог / 5.4.2: сценарій 49

`npm test -- password-dialog.spec.mjs` перевіряє встановлене розширення: native dialog/AX names,
Enter з другого поля, Tab/Shift+Tab, Escape, невірний пароль, cancel,
відновлення й дозволене видалення після правильної перевірки.
Локально Firefox 153: 49 і наявний 22 пройшли; native Chromium очікує CI.
Див. `docs/accessibility-roadmap.md`. `update.js` для 5.4.2 не змінено.


## A11Y-03 / 5.4.3: Feedback, Rule Packs and Schedule

Scenarios 50–51 cover named dialogs, real Tab/Shift+Tab, Escape, background
inertness, nested and standalone Schedule focus, validation, group editing,
one explicit Rule Pack save and Feedback dismissal. Node tests separately
cover controlled storage/tab failures, duplicate submissions and stale results.
Patch releases leave `update/update.js` unchanged.


## A11Y-04 / 5.4.4: keyboard rule state and chart day (52)

Scenario 52 checks native Space/Enter rule toggles, saved pressed state and
replacement focus; protected disabling still requires the real password gate,
including Escape cancellation. It checks chart radio names/roles, trusted
activation, exact daily text, one Tab stop, wrapping arrows, Home/End and visual
RTL direction. Local Firefox 153 temporary-install run passed; baseline 5.4.3
fails at its mouse-only SPAN. New full headed CI remains required.
See `docs/accessibility-roadmap.md` for evidence and platform limits.


## A11Y-04 / 5.4.5: native 200% browser zoom (53)

Scenario 53 resizes the isolated native browser window and calls the real
`tabs.setZoom(tabId, 2)`. It checks `tabs.getZoom`, CSS viewport and doubled DPR;
CSS zoom and Playwright viewport emulation do not stand in for browser zoom.
It checks compact editor action labels, a retained Daily Limit draft, Schedule
geometry/group focus/Escape, one explicit saved rule, and Rule Packs/password
modal geometry. It restores zoom and window size in `finally`. Chromium uses
`@native-visibility` for its existing native viewport fixture; Firefox headed
runs start a window manager. The registered totals are 51 Chromium and 52 Firefox.

Local Firefox 153 temporary-install run passed. On baseline 5.4.4 the same
scenario fails because the Options body exceeds the real zoomed viewport.
Focused loopback DOM/CSS checks cover en/uk/de/ar at 320px, de/ar at 360px and
en at 1280px in Blink 151 and Firefox 153. Saved-rule table widths and address
wrapping remain unchanged by request. New full native CI, actual screen reader,
Android/macOS and minimum-version checks remain required. Baseline 5.4.4 Firefox
CI passed 51/51; the Chromium run was cancelled after 20 passes.
See `docs/accessibility-roadmap.md` for exact scope, sources and limitations.


## A11Y-04 / 5.4.6: Popup keyboard state and focus (54)

Scenario 54 checks computed names for Popup URL fields and native rule buttons,
trusted Space/Enter, saved pressed state, focus after deferred replacements,
password cancellation/authorization, real Focus start/stop availability, and
background refresh/removal focus. It reads actual storage and uses production
handlers; the final background changes seed isolated test data. Node regressions
separately control pending authorization, duplicate activation and read races.
The registered totals are 52 Chromium and 53 Firefox scenarios.

Firefox 153 temporary-install scenario 54 passes; baseline 5.4.5 fails at the
old SPAN. Loopback Blink/Firefox rendering is separate from installed Chrome
and actual screen-reader speech. See `docs/accessibility-roadmap.md`.

Base 5.4.5 CI: Chromium 51/51; Firefox 50/52 (27 and 49 failed). Firefox 27 now
waits for the previous Save/visibility refresh before Add using the existing
DOM-settle guard. There is still no settle between Add and the early field
transition, and the native former-100ms callback gate remains in place.
Scenario 49 waits for the exact computed AX names after the trusted key event;
no user action is replayed and no deadline is increased. New scenario 54 also
reacquires a stale WebDriver name read while real refreshes replace its row.
Local Firefox 153 scenarios 27/49 pass. Exact CI Firefox 158.0b2 cannot launch
locally (SIGBUS before --version), so a new full headed CI remains necessary.

## A11Y-04 / 5.4.7: Popup notification lifecycle (55)

Scenario 55 checks a pre-existing empty polite/atomic status, two trusted Enter
activations of the real invalid-Focus-duration path and an ordered pending
message from the production mutation formatter. It verifies repeated text with
an empty update between notices, computed status role, unchanged focus, no Focus
start, native Tab reachability, the production Feedback prompt controller with
real eligible storage, Escape/resume and a clean status after navigation.
The pending message is a formatter probe, not a simulated committed mutation.
The manual Feedback email button is not used to open the prompt.

Registered totals: **53 Chromium / 54 Firefox**. Local temporary-install native
Firefox 153 passes; baseline 5.4.6 fails because the persistent status is absent.
This is a Popup tab, not the toolbar window. Blink 151 / Firefox 153 loopback
checks cover 16 narrow/RTL/large-text/preference states and actual keyboard
scrolling; they do not replace installed Chromium or screen-reader speech.
`npm run check`: Chromium 1969/1969, Firefox 1948/1948; validation and 70 contrast
pairs pass. No suite deadline or retry policy changes.

Base 5.4.6 native CI is green: [Chromium 52/52](https://github.com/MarkAlexI/blockSiteExtension/actions/runs/39930252787)
and [Firefox 53/53](https://github.com/MarkAlexI/blockSiteFirefox/actions/runs/39929856345).
The new 5.4.7 full headed CI still needs to run after applying the patch.

## A11Y-04 / 5.4.8: Settings field validation and save feedback (56)

Scenario 56 uses real Options controls and trusted Enter, real rule validation
and commits, per-field descriptions, retained drafts, Daily Limit rejection,
duplicate Save guards and Add/Edit/Search focus outcomes. Native alert must not
open. A forwarding RPC gate controls timing before dispatch; one successful add
reply gets a controlled pending flag to exercise the UI state. This is not a
native DNR failure simulation, and no mutation is retried.

The error messages share the existing five columns below the editor and provide
localized links to each invalid field. Six loopback layouts per engine cover
narrow screens, RTL, large base text and forced-colors; all twelve saved-column
comparisons match the baseline. The 36 error states have no axe WCAG A/AA
violations, with some color-contrast results incomplete. Node results:
Chromium 1985/1985, Firefox 1964/1964, validation and 70 contrast pairs.
Registered totals: **54 Chromium / 55 Firefox**. Native Firefox 153 scenario 56
passes; baseline 5.4.7 fails at the missing persistent Options status.

Base 5.4.7 CI: [Firefox 54/54](https://github.com/MarkAlexI/blockSiteFirefox/actions/runs/39938638076)
and [Chromium 52/53](https://github.com/MarkAlexI/blockSiteExtension/actions/runs/39938463923).
Scenario 55 passes in both. Chromium startup restore fails in setup while
waiting for install Options. The artifact confirms enabled persistent unpacked
5.4.7 and a live worker/process, with no Options target observed. The missing
page's cause is not established by these artifacts; its assertion is retained.


## A11Y-04 / 5.4.11: keyboard-accessible rule deletion (59)

Scenario 59 exercises Options and Popup with trusted keyboard input. The Strict
Mode countdown uses the real ten seconds, requires a second activation and
supports Escape and native Cancel. A focused confirmation survives the normal
five-second inactivity window. The test verifies a computed site-specific name,
a quiet timer, pending duplicate guards, real assignment/whitelist commits,
explicit retry and neighboring/empty-list focus. Native Tab continues from a
later user focus choice. A forwarding RPC gate controls dispatch timing; one
failed reply is deliberately modeled for the UI retry, not a real worker error.

Local Firefox 153 temporary installation passes scenario 59. Loopback Blink 151
and Firefox 153 cover 48 configurations / 144 idle, waiting and ready states:
Popup and Options in both variants, narrow screens, RTL, enlarged base text and
forced-colors. Saved-column widths match idle. Axe reports no A/AA violations;
color-contrast and label-content-name-mismatch have incomplete results. These
checks distinguish native Firefox tab behavior from API-model layout tests.


## Statistics refresh і keyboard focus, 5.4.12

Спільний scenario 60 у `statistics-scenarios.mjs` перевіряє named range group,
нативні Tab/Arrow/Home, незалежні вибрані дати, storage refresh сфокусованого
radio, later Search choice, 7/30-day fallback, overlapping reads і safe retry.
Gate затримує доставлення справжнього snapshot; окрема method error є UI fixture,
а не відтворенням нативної API-відмови. Firefox 153 Linux headless temporary
installation проходить цей focused scenario з 1 body started, 0 failed/blocked.
Цей результат не є повним suite або доказом Chromium/Edge/Android/macOS.

## Backup import і keyboard focus, 5.4.13

Спільний scenario 61 у `import-scenarios.mjs` перевіряє persistent localized
status, реальний File read із затриманою delivery, duplicate keyboard activation,
ignored second selection і один worker replacement. Пізніший Search choice
скасовує ще не підтверджений import. Explicit retry проходить справжній password
dialog і native confirm; gate утримує відповідь після реального worker commit,
щоб перевірити збереження Search focus/draft і результат після toast expiry.
Generation є opaque token; кількість intents спостерігається окремо.

Local Firefox 153.0 / geckodriver 0.37.0 / Linux headless temporary installation:
61 і наявний reader scenario 18 passed. File-input upload не є автоматизацією
OS chooser cancellation. Pending sync і failure interleavings перевірені Node
API-model tests. Native Chromium/Edge, screen-reader speech, Android і minimum
browser acceptance не випливають із цих результатів. Поточна реєстрація:
59 Chromium tests / 60 Firefox scenarios; listing не означає execution.

## Clear All / Reset Settings, 5.4.14

Спільні scenarios 62/63 у `bulk-settings-scenarios.mjs` перевіряють shared
Import/Clear/Reset guard, native keyboard/password/confirm і persistent results.
62 затримує пароль у першому Options, імпортує нові rules в іншому та перевіряє
worker stale-generation rejection. Fresh Clear з delayed real reply зберігає
пізніший Search focus/draft; repeated/conflicting Enter не додає mutations.
63 затримує acknowledgement реального reset write, перевіряє exact defaults,
пізніший notification field choice через Space двічі та Search draft/disclosure,
окремо рахує reset і наступні setting saves, перевіряє document identity після
попереднього reload deadline. Delivery gates не замінюють native write results.

Firefox 153.0 / geckodriver 0.37.0 / Linux headless temporary installation:
49/61/62/63 passed у фінальних focused invocations. Native Chromium/Edge локально
обмежений AF_UNIX EPERM; screen-reader speech, OS chooser cancellation,
cloud-sync completion, native API failures, Android і minimum browser acceptance
не випливають із цих результатів. Поточна реєстрація: 61 Chromium tests /
62 Firefox scenarios; listing не є execution. Таймаути та retries не збільшено.


### Pomodoro 5.7.0: cycle protection and controls

Hardcore protects the entire Pomodoro, including breaks, and requires automatic
continuation. The saved end time survives recovery; explicitly skipping a break
can shorten it. Overdue recovery never invents work intervals. A partial recovery
interval clipped by the end time is not counted as a completed work session.

Cases 97–100 exercise responsive fields at 320/360/768 CSS pixels, 200% text,
RTL labels, visible active buttons, modal cancellation/keyboard focus, protected
breaks and popup reopening, fixed-deadline recovery, and confirmation racing an
automatic work transition. Small iframe viewports exercise real layout without
claiming Android API coverage. Transition tests alter saved fixture deadlines;
production alarms and clock APIs remain native.

Firefox case 95 requires persistent installation. A temporary unsigned add-on
cannot establish preservation across a full browser restart. Keep that result
separate from popup reopening, native alarm recovery and API-model startup tests.


## Scripting result data contract (132)

Scenario 132 imports the production `readAndObserveDailyLimitVisibility` and
passes that exact function to the real `scripting.executeScript` API. Its raw
result is inspected inside the extension context before BiDi/Playwright JSON
transport can normalize a class, accessor or unsupported value. The exact
`{ visibilityState, hidden, hasFocus }` plain data shape must survive both JSON
and structured clone unchanged. Top frame, native DOM controls and a real
visible → hidden → visible tab sequence are required; no args are passed by
the production probe. Native DNR blocking, its HTTP positive control and exact
inactive 123417/43991ms budgets remain required.

Node guards reject rich/undefined/function/accessor/Proxy/cyclic data before
serialization; production-tracker tests compare both modeled transports,
including nullable hasFocus and exact foreground accounting with remainders.
The helpers do not change extension runtime, CSP, permissions or accounting.
This is warm desktop API acceptance, not physical Android visibility, OS sleep,
Safari/WebKit acceptance or a change to browser serialization defaults.


Scenario 132 provenance compares the SHA-256 of the packaged module bytes
fetched in the extension context with the raw module file read in Node.
Playwright transforms Node-side imports, so their `Function.toString()` is
not the original asset text. The injected function is still the actual
production export; its source text is retained only for diagnostics. Payload,
frame, native DOM, HTTP/DNR and exact accounting assertions are unchanged.
This corrects the core failure in ee40e22. The separate macOS arm64 restart
worker-catalog bootstrap failures are not accepted as fixed by this change;
readiness, transport retries and scenario deadlines are unchanged.

## First toolbar Popup during installation (133)

Scenario 133 starts a clean, headed Chrome profile and uses the native Load
unpacked dialog. The isolated runtime holds delivery of the first successful
rules read in the MV3 worker. While the read is held and install Options is
pending, XTEST activates Add and Save in the native toolbar Popup. The worker
must receive one request before release and send one successful reply after it.

After the normal localized install boundary, the test requires one stored
rule and its dynamic DNR rule. The target reaches the loopback server before
installation and is blocked before HTTP on the first post-install navigation.
A separate allowed URL still reaches the server. The clean profile supplies
all application state, and the latency probe lives in the disposable runtime.

Run from `e2e` on Linux with the same X11 and Chrome dependencies as lifecycle CI.

```sh
BD_E2E_GROUP=lifecycle xvfb-run -a npx playwright test fresh-install-popup.spec.mjs
```

The launch-order and worker-state tests exercise the early hook and the
production rule mutation with modeled browser APIs. The headed scenario
provides the toolbar and network evidence.

## Manual Focus expiry while Chrome is closed (135)

The second test in `focus-restart-native.spec.mjs` starts a real one-minute
Hardcore Focus session, proves native blocking and closes the owned Chrome
process normally before its original deadline. The same profile is relaunched
after the deadline has passed with no browser process running. Before opening
Popup or Options, read-only MV3 observations require one saved completion,
unchanged exact inactive budgets, the complete alarm inventory and Basic DNR.
The Focus-only origin must then receive HTTP while the Basic origin stays
blocked. A second full process restart and both readers must retain the single
completion without another Focus write or completion callback.

Native ActivityLog must contain exactly one complete inactive Focus write in
the recovery process and none in the following process. An old one-shot alarm
callback may arrive once or may be cleared by startup reconciliation; neither
ordering substitutes for the saved state and statistic. Transient activation,
duplicate writes/callbacks, another deadline and missing log controls fail.
The existing 210-second per-file bound, retries=0 and CI groups are unchanged.
This covers a clean persistent-profile restart, separately from paused-process
scenario 39, active restoration 134, idle unload, crash and device sleep.

```sh
BD_E2E_GROUP=lifecycle xvfb-run -a npx playwright test focus-restart-native.spec.mjs
```

Oracle/unit checks and listing are not native acceptance. Record the actual
headed CI result for 135 before claiming browser coverage. See the current
[Chrome alarm persistence contract](https://developer.chrome.com/docs/extensions/reference/api/alarms#persistence)
and the historical [startup discussion](https://groups.google.com/a/chromium.org/g/chromium-extensions/c/QjuCv-LRK2c/m/qYx70RYhAwAJ).

## FQDN ports and native URL serialization (136)

The URL-safety file includes a serialization scenario with nine filters and
forty-four declared cases: domain-label boundaries, DNS trailing dots,
literal paths, `%2F`, `%252F`, encoded question/hash paths, an encoded query-
value partial filter and protected-domain DNR exclusions. Every case first
reaches real HTTP with no Basic rule. Armed rows require nineteen blocks
before HTTP and twenty-five fresh HTTP/DOM identities. Nine removal controls
must reach HTTP again; exact inactive 123417/43991 ms budgets remain.

Encoded question and hash data stay in the path. The literal query and
fragment controls keep their different structure; fragment text is excluded
from the HTTP receipt but retained in the browser URL. The query-value phase
uses the established partial-filter syntax (not a normal URL rule, whose
query is discarded). Bare query separators, double escapes, and a different
parameter position are independent negative controls. The marker is added
without re-encoding other query data. HTTP URL and Chromium raw request-target
receipts must retain the escapes; native readback and budget guards remain.

Its scoped `@native-url-serialization` tag maps the owned fixture hostnames
with and without a final DNS dot to loopback. Test documents use the real
HTTP server, not route fulfillment. Production compiler/matcher modules are
imported from the installed runtime. The literal filter contract is retained:
domain-only rules cover the dot alias; path rules keep the dot and non-default
port. No path is decoded before compilation or matching.

The protected-exclusions phase arms the ordinary fragment `markdigital`.
It requires the installed native rule to retain both `markdigital.cc` and
`markdigital.cc.` in `excludedRequestDomains`. The exact protected authorities
and child subdomain (both spellings) must reach HTTP; three suffix impostors
must block before HTTP, and a prefixed label and path-only lookalike remain
allowed. The protected test path, unique scenario token and loopback port
scope fixture access; no request is forwarded to the real protected host.
The extra DNS mappings apply only to `@native-protected-serialization`.

Relevant native-engine discussion: [Bugzilla 2107531](https://bugzilla.mozilla.org/show_bug.cgi?id=2107531).

This caught a production classifier defect: a bare `host.:port/path` looked
like an unsupported scheme, so DNR synchronization excluded it before the
compiler. The classifier now accepts one optional final hostname dot before
the port. Unsupported schemes, protected domains and double-final-dot inputs
retain their existing guards. Saved rules and filter semantics are preserved.

```sh
xvfb-run -a npx playwright test url-safety.spec.mjs --grep 'URL serialization:'
```

The test runs in core. Unit/model/loopback transport checks do not establish
native Chromium acceptance; record its actual hosted browser result.


### Native Popup reopening (151)

Scenario 151 opens twenty genuine browser-action panels, sends sixteen native Escape inputs and uses the production Options link four times. Each toggle uses XTEST pointer input, preserves one saved assignment and its replacement generation, changes that rule's persisted revision, and checks actual dynamic DNR. It also performs one allowed and one blocked fixture navigation. Five different Options documents must replace their closed predecessors. The evidence oracle rejects missing cycles, reused documents, synthetic inputs, stale revisions, duplicate rules and incorrect blocking.

This test uses the existing Linux/X11 desktop backends and the current per-scenario deadlines; it adds no retries or product changes. It is required in Linux core. The 24-scenario macOS smoke inventory stays unchanged.
