/**
 * Guard the rules that decide which care profile is open.
 *
 * The account's default profile is read from `GET /users/me/preferences`, and the profile
 * list from `GET /profiles`. They are separate requests, they answer in either order, and
 * three components (the sidebar switcher, the header dropdown, the dashboard) each pick a
 * profile from their own render to have something to show meanwhile. The default must win
 * over every one of those automatic picks, and lose to a choice the user actually made.
 *
 * That is a lot of orderings for something with one visible symptom -- "it opened the wrong
 * profile" -- and the bug it is guarding against was intermittent in the browser: it needed
 * an automatic pick to land *after* the preferences, which happened on some loads and not
 * others. Instrumenting the store changed the timing enough to hide it. The reducer is pure,
 * so replaying the orderings directly is both exhaustive and deterministic, which a browser
 * test of this was not.
 *
 * Run with `npm run test:profile-selection`.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import path from 'node:path';
import assert from 'node:assert';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SLICE = path.join(HERE, '..', 'src', 'store', 'slices', 'profileSlice.ts');
const require_ = createRequire(path.join(HERE, '..', 'package.json'));
const ts = require_('typescript');

// ---------------------------------------------------------------- load the real reducer
const source = readFileSync(SLICE, 'utf8');
const js = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const moduleExports = {};
new Function('exports', 'require', js)(moduleExports, require_);

const {
  profileSlice,
  setProfiles,
  setDefaultProfileId,
  setActiveProfileId,
  setActiveProfileFallback,
  resetProfiles,
  selectProfileSelectionSettled,
} = moduleExports;

const reducer = profileSlice.reducer;

const A = { id: 'aaaaaaaa-0000-0000-0000-000000000001', fullName: 'Albert' };
const B = { id: 'bbbbbbbb-0000-0000-0000-000000000002', fullName: 'Betty' };
const C = { id: 'cccccccc-0000-0000-0000-000000000003', fullName: 'Carol' };
/** The list as the API returns it: Betty first, so Betty is every fallback's choice. */
const LIST = [B, A];

const name = (id) => [A, B, C].find((p) => p.id === id)?.fullName ?? (id === null ? '(none)' : id);

let failures = 0;
function scenario(title, actions, expected) {
  let state = reducer(undefined, { type: '@@INIT' });
  for (const action of actions) {
    state = reducer(state, action);
  }
  const got = name(state.activeProfileId);
  const ok = got === expected;
  if (!ok) failures++;
  console.log(`  ${ok ? 'ok  ' : 'FAIL'}  ${title}`);
  if (!ok) console.log(`          expected ${expected}, got ${got}`);
  return state;
}

console.log('Which profile is open, for every order the two requests can answer in:');
console.log('');

// ---------------------------------------------------------------- the orderings
scenario(
  'profile list first, then the preferences',
  [setProfiles(LIST), setDefaultProfileId(A.id)],
  'Albert',
);

scenario(
  'preferences first, then the profile list',
  [setDefaultProfileId(A.id), setProfiles(LIST)],
  'Albert',
);

scenario(
  'a component picks one to render before the preferences land',
  [setProfiles(LIST), setActiveProfileFallback(B.id), setDefaultProfileId(A.id)],
  'Albert',
);

scenario(
  'THE BUG: an automatic pick lands after the default was applied',
  [setProfiles(LIST), setDefaultProfileId(A.id), setActiveProfileFallback(B.id)],
  'Albert',
);

scenario(
  'THE BUG, several late automatic picks, as three components really do',
  [
    setProfiles(LIST),
    setActiveProfileFallback(B.id),
    setDefaultProfileId(A.id),
    setActiveProfileFallback(B.id),
    setActiveProfileFallback(B.id),
    setProfiles(LIST),
  ],
  'Albert',
);

scenario(
  'preferences arrive while the list is still empty, then the list',
  [setActiveProfileFallback(B.id), setDefaultProfileId(A.id), setProfiles(LIST)],
  'Albert',
);

// ---------------------------------------------------------------- the user still wins
scenario(
  'a deliberate switch beats the default, whenever it arrives',
  [setProfiles(LIST), setDefaultProfileId(A.id), setActiveProfileId(B.id)],
  'Betty',
);

scenario(
  'a deliberate switch made before the preferences land also wins',
  [setProfiles(LIST), setActiveProfileId(B.id), setDefaultProfileId(A.id)],
  'Betty',
);

scenario(
  'a deliberate switch is not undone by a later automatic pick',
  [setProfiles(LIST), setActiveProfileId(A.id), setActiveProfileFallback(B.id)],
  'Albert',
);

// ---------------------------------------------------------------- degenerate cases
scenario(
  'no default set: the first profile is opened',
  [setProfiles(LIST), setDefaultProfileId(null)],
  'Betty',
);

scenario(
  'a default naming a profile this account cannot see falls back',
  [setProfiles(LIST), setDefaultProfileId(C.id)],
  'Betty',
);

scenario(
  'the open profile disappearing from the list moves the selection',
  [setProfiles(LIST), setDefaultProfileId(A.id), setProfiles([B])],
  'Betty',
);

scenario('an empty list clears the selection', [setProfiles(LIST), setActiveProfileFallback(null)], '(none)');

// ---------------------------------------------------------------- "is it settled yet?"
console.log('');
console.log('When the selection is settled enough to write into the URL:');
console.log('');

function settled(title, actions, expected) {
  let state = reducer(undefined, { type: '@@INIT' });
  for (const action of actions) state = reducer(state, action);
  const got = selectProfileSelectionSettled({ profile: state });
  const ok = got === expected;
  if (!ok) failures++;
  console.log(`  ${ok ? 'ok  ' : 'FAIL'}  ${title}${ok ? '' : `  -- expected ${expected}, got ${got}`}`);
}

settled('not before the preferences have been read', [setProfiles(LIST)], false);
settled('once the default has been applied', [setProfiles(LIST), setDefaultProfileId(A.id)], true);
settled('once we know there is no default', [setProfiles(LIST), setDefaultProfileId(null)], true);
settled(
  'when the default names a profile that is not in the list, rather than waiting forever',
  [setProfiles(LIST), setDefaultProfileId(C.id)],
  true,
);
settled(
  'not while the default is known but the list has not arrived',
  [setDefaultProfileId(A.id)],
  // The default is still pending: it names a profile that may yet appear.
  false,
);

// ---------------------------------------------------------------- sign out
console.log('');
let signedOut = reducer(undefined, { type: '@@INIT' });
for (const action of [setProfiles(LIST), setDefaultProfileId(A.id), resetProfiles()]) {
  signedOut = reducer(signedOut, action);
}
const cleared =
  signedOut.activeProfileId === null &&
  signedOut.defaultProfileId === null &&
  signedOut.defaultApplied === false &&
  signedOut.defaultResolved === false &&
  signedOut.profiles.length === 0;
if (!cleared) failures++;
console.log(`  ${cleared ? 'ok  ' : 'FAIL'}  signing out clears the default along with everything else`);

console.log('');
if (failures) {
  console.error(`${failures} check(s) failed.`);
  process.exit(1);
}
console.log('All profile-selection orderings behave.');

assert.ok(true);
