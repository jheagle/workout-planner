# workout-planner

[![tests](https://github.com/jheagle/workout-planner/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/jheagle/workout-planner/actions/workflows/tests.yml)

Plan daily and weekly workouts based on goals and muscle groups.

## Data

The workout history lives in `database/` (json-fs-query records). Weights are stored as entered, in the unit the
equipment shows (`weight` and `unit`, kg or lbs), and the page shows them in the viewer's unit. Three scripts fill it:

- `node scripts/import-sheets.js upper=<csv> lower=<csv> core=<csv> [--replace] [--dry-run]` imports the history from
  the Google Sheets CSV exports. `--replace` re-imports the sheets' date range from scratch.
- `node scripts/migrate.js` runs the database migrations that haven't run yet (`assets/js/data/migrations.js`).
- `node scripts/apply-muscle-map.js` writes the muscle map (`assets/js/data/muscleMap.js`) into `database/`: the
  muscles, their regions, and each exercise's share of the work per muscle.

## Modules

<dl>
<dt><a href="#module_savePlan">savePlan</a></dt>
<dd><p>Saving an accepted plan: the plan&#39;s weeks become dated rows in planned_workouts, one per exercise, under one row in
plans. Only a plan that passed every check is saved (generatePlan&#39;s status &#39;ok&#39;); a newer plan replaces the active
one, so the page always shows a single plan.</p>
</dd>
<dt><a href="#module_planSchema">planSchema</a></dt>
<dd><p>The shape of a plan: what the model must return (as a JSON schema, for structured outputs) and what the checks
read. The schema holds only the shape (types, required fields, no extra fields); ranges and rules (sets, reps,
weights the equipment can make, weekly volume) are the checks&#39; job (planChecks.js), so their errors can name the
exact field and the model can fix it.</p>
<p>A plan is weeks of training days. A day is placed by <code>dayOfWeek</code> (1 Monday to 7 Sunday), so the checks can see
rest between days; saving a plan turns these into future-dated workouts from its start date. LJS-2, 2026-11-26.</p>
</dd>
<dt><a href="#module_planSchedule">planSchedule</a></dt>
<dd><p>The shape of a plan&#39;s weeks, decided by code before the model sees anything: when each week starts, which
training phase it falls in (cut, maintain or bulk), and what kind of week it is. The model fills the weeks in;
the checks hold it to this schedule. LJS-2, 2026-11-27.</p>
<p>Kinds of week:</p>
<ul>
<li><code>build</code>: normal training, weights climb.</li>
<li><code>lighter</code>: a planned easier week every <code>deloadEvery</code> weeks (Joshua&#39;s history dips about every 3-4 weeks, so plan
it instead of hitting it). Fewer sets, no heavier than the last build week.</li>
<li><code>taper</code>: the week before the goal test. Fewer sets, weights may still climb a little.</li>
<li><code>test</code>: the last week, where the goal is tested.</li>
</ul>
<p>Phases set the pace: strength climbs faster in a bulk than in a cut. A phase comes from the profile&#39;s calendar;
a week outside every phase is <code>maintain</code>.</p>
</dd>
<dt><a href="#module_planPrompt">planPrompt</a></dt>
<dd><p>What the model reads: the instructions (the system prompt) and the context, and the message for the fix round.
The rules in the instructions are written from the same numbers the checks use (LIMITS, and PHASE_PACE through the
request&#39;s maxRisePercent), so the prompt and the checks can&#39;t drift apart. LJS-2, 2026-11-27.</p>
<p>Caching: the instructions never change and the context is the same in both rounds, so the context block is
marked for the prompt cache and the fix round reads it from there.</p>
</dd>
<dt><a href="#module_planModel">planModel</a></dt>
<dd><p>The model behind one small interface, so the generator, the tests and later the evals don&#39;t care which model it
is (Claude now; maybe a cheaper specialised model later, compared by the same evals). LJS-2, 2026-11-27.</p>
<p>A plan model is <code>{name, propose({system, messages, schema})}</code>; <code>propose</code> resolves to
<code>{plan, content, usage, model}</code>: the parsed plan (null when the reply isn&#39;t JSON), the reply&#39;s content blocks
exactly as they came (the fix round sends them back unchanged), the token usage and the model that answered.</p>
</dd>
<dt><a href="#module_planFixture">planFixture</a></dt>
<dd><p>A small gym and history for the plan tests (and later the evals&#39; mocks): rows as the database holds them, a goal,
and a plan that passes every check, to break one rule at a time.</p>
</dd>
<dt><a href="#module_planEvals">planEvals</a></dt>
<dd><p>The eval set for the plan generator: a few goals, run through the real generator, graded by the same checks the
generator uses. One run answers: how often does a plan pass, on the first round or after the fix round, which
rules break most, and what it costs in tokens, dollars and minutes. Runs are saved, so a later change to the
rules can re-grade old plans without paying for new ones, and two models or effort levels can be compared on the
same cases. LJS-2, 2026-12-06.</p>
<p>In CI the evals run on fake models (planEvals.test.js); real runs are on demand with <code>npm run evals</code>, because
each case is a real model call (about $1 and a few minutes at high effort).</p>
</dd>
<dt><a href="#module_planContext">planContext</a></dt>
<dd><p>What a plan is built from, gathered by code (never by the model): the exercises this gym&#39;s equipment allows, each
with the muscles it works, its last session and an estimated one-rep max, plus the goal, the gym profile and the
muscles that need attention now, and the schedule of weeks (planSchedule.js). The checks use all of it; the model
only gets the fields in planRequest. LJS-2, 2026-11-26.</p>
</dd>
<dt><a href="#module_planChecks">planChecks</a></dt>
<dd><p>The code that checks a plan: the model proposes, these decide. Every error names the exact field
(<code>weeks[1].days[0].exercises[2].weight</code>) and what&#39;s wrong with it, so one fix round can hand the model the list,
and the evals grade plans by the same checks. LJS-2, 2026-11-26.</p>
<p>How it reads: <code>checkPlan</code> lays the plan out flat once (every day and every exercise with its path), then runs
the rules in <code>PLAN_RULES</code>, one small function per rule, and collects their errors. To add a rule, write a function
and list it there. The limits are starting points, kept in <code>LIMITS</code> to tune from real plans.</p>
</dd>
<dt><a href="#module_gymProfile">gymProfile</a></dt>
<dd><p>The gym a plan is built for: which equipment there is, the weights each piece can actually be set to, and the
days and time there are to train. A plan&#39;s weights must be ones the equipment can make (a barbell can&#39;t hold 137
lbs with 2.5 lb plates), so every weight is rounded to its equipment&#39;s steps.</p>
<p>A loaded piece of equipment is <code>{unit, min, step, max}</code>: it makes min, min + step, min + 2 x step, ... up to max
(no max: no limit). A barbell with a 45 lb bar and 2.5 lb plates is min 45, step 5 (one plate a side). Equipment
with no weight of its own (a bench, a pull-up bar) is <code>{}</code>.</p>
<p>An assisted machine (<code>assisted: true</code>) runs backwards: its weight is a counterweight that helps, so less is harder.
Plans progress it down, not up. LJS-2, 2026-11-26; assisted 2026-11-28.</p>
</dd>
<dt><a href="#module_generatePlan">generatePlan</a></dt>
<dd><p>The plan generator: the model proposes, code checks. Build the context, check the goal (an unrealistic goal never
reaches the model), ask for a plan, check it, and when it breaks rules send the exact errors back for one fix
round. The result says what happened in every round, for the evals and for showing why a plan was refused.
LJS-2, 2026-11-27.</p>
</dd>
<dt><a href="#module_workoutTextModel">workoutTextModel</a></dt>
<dd><p>The lines of a typed workout the parser couldn&#39;t read (workoutText.js), read by a model and then checked by code
(WP-11): the model proposes the sets, and every number it gives must be in the line it read, so it can&#39;t invent a
weight or a rep count. What fails a check goes to the review file instead of the database.</p>
</dd>
<dt><a href="#module_workoutText">workoutText</a></dt>
<dd><p>Reading workouts typed out as text, the way Joshua wrote them in Strava descriptions (WP-11):
&quot;MTS Row: 95lbs, 3x8&quot;, &quot;Cable Chest Flys: 60lbs, 10; 65lbs, 2x8&quot;, &quot;Pull-ups: 3x12&quot;, &quot;Leg Press: 90kg, 3x12&quot;.
The parser reads only that strict shape; any other line with an exercise and numbers is left for the model
(workoutTextModel.js) and checked after, and prose is skipped.</p>
</dd>
<dt><a href="#module_uuidPrimaryKeys">uuidPrimaryKeys</a></dt>
<dd><p>WP-60: one kind of primary key, a UUID, for every record. The first rows were written by hand with numbers (the 14
muscles, 3 exercises and 6 workouts the app started with) and later reference rows with readable names (equipment
&#39;barbell&#39;, muscle &#39;chest_upper&#39;, category &#39;upper&#39;), while every row added since got a generated UUID.</p>
<p>Reference data (muscles, equipment, categories) keeps its readable name as <code>key</code>: code, imports and the planner use
the key, never the id or the display name, so names can be translated (APP-9).</p>
<p>Every record with an id to change, and every record that links to one, is read whole, dropped and created again
with the new ids: json-fs-query&#39;s <code>alter</code> can&#39;t make a field <code>auto</code> or add a unique key, and deleting a row whose
text id is stored as a number leaves it in the primary key&#39;s index (json-fs-query 3.7.0), so rows can&#39;t be replaced
one at a time. Plans and planned workouts keep their records; only their links are updated.</p>
<p>Not all or nothing across records: run it on a database that&#39;s in git (database/ is), so a failure can be undone
with <code>git checkout database/</code>.</p>
</dd>
<dt><a href="#module_units">units</a></dt>
<dd><p>Weights in kg or lbs, and timed holds. A workout stores its weight as entered, in the unit the equipment shows
(<code>weight</code> as decimal text, since json-fs-query has no decimal type, and <code>unit</code>), and every weight is shown in the
viewer&#39;s preferred unit, with the entered value kept alongside. Holds are whole <code>seconds</code>. WP-8, 2026-11-26: most
gym equipment here is in lbs, while Joshua thinks in kg.</p>
</dd>
<dt><a href="#module_sheetImport">sheetImport</a></dt>
<dd><p>Importing Joshua&#39;s workout history from his Google Sheets (&quot;Workout Progress - Upper Body / Lower Body / Core&quot;,
exported as CSV). Each sheet is a grid: the first row is session dates (newest first), each later row an exercise,
and each cell what was done that day, as <code>;</code>-separated groups of <code>weight, reps</code>:</p>
<p>  300lbs, 10            one set of 10 at 300 lbs
  60lbs, 2x5            2 sets of 5
  50lbs, 6,10           a set of 6, then a set of 10
  3x8                   bodyweight: 3 sets of 8
  02:00:00 / 2x 30 seconds / 5x0:30   timed holds (Sheets turns 2:00 into 02:00:00)</p>
<p>Anything else is read as far as it can be, and the cell&#39;s own text is kept in the workout&#39;s note so nothing is lost.
This module only parses; scripts/import-sheets.js writes to the database.</p>
</dd>
<dt><a href="#module_muscleMap">muscleMap</a></dt>
<dd><p>The muscle map: every muscle (some split into regions that training can target separately) and how much of each
exercise&#39;s work each muscle does. Worked out with Joshua on 2026-11-26 (WP-1; the discussion and the reasons are in
tm&#39;s WP/muscle-map).</p>
<p>Rules:</p>
<ul>
<li>An exercise links to a region where its muscle has them (Chest: upper, mid/lower), otherwise to the muscle.</li>
<li>A rank is the muscle&#39;s share of the work, 0-100: 100 the target, 60-80 strong, 30-50 minor. Estimates, to be
fine-tuned.</li>
<li>No stabilizers, except the core on lifts that need heavy bracing (squats including hack and Smith, deadlifts,
RDLs, standing presses): abs, obliques and erector spinae get about 20.</li>
<li>An exercise is mapped for its usual form (cable cross: high to low).</li>
</ul>
</dd>
<dt><a href="#module_migrations">migrations</a></dt>
<dd><p>Changes to the database&#39;s records, in order. Each one checks whether it has already run, so <code>migrate()</code> can be run
any time: on database/ by scripts/migrate.js, and on every test database (testDatabase.js), so tests always see
the current schema even before database/ has been migrated.</p>
</dd>
<dt><a href="#module_instagramCaptions">instagramCaptions</a></dt>
<dd><p>Workouts typed into Instagram captions (WP-11), as rows the history review reads like Strava&#39;s. Captions come
from an Instagram data download (posts.json&#39;s &quot;Caption&quot; labels, plus reels), gathered into
[{date, timestamp, text}]. A trip post written later starts with the day it is about (&quot;March 12&quot;): that day is
the workout&#39;s. Only captions that type out weights or sets are kept, and runs, weigh-ins and meals are left out.</p>
</dd>
<dt><a href="#module_historyImport">historyImport</a></dt>
<dd><p>Importing past workouts from a reviewed file (scripts/history-review.js, WP-11): one workouts row per set group,
marked with its source. Exercises the review matched to a new name are created first (name and description only:
their muscles are mapped later). A date that already has workouts is left alone, so the import never doubles a
day and can be run again.</p>
</dd>
<dt><a href="#module_garminWeights">garminWeights</a></dt>
<dd><p>Bodyweight from a Garmin Connect export (WP-9, WP-11): the userBioMetrics file
(DI_CONNECT/DI-Connect-Wellness/<id>_userBioMetrics.json) has every weigh-in, in grams. Only the weight and its
day are kept; the file&#39;s other health values stay out. One entry a day (the day&#39;s last weigh-in), in kg to 0.1,
which is how Garmin takes it. 2026-12-06.</p>
</dd>
<dt><a href="#module_garminSummaries">garminSummaries</a></dt>
<dd><p>Strength sessions from a Garmin Connect export&#39;s summaries (WP-11), for days with no typed log anywhere else.
Each summary exercise has only totals: sets, reps, and volume (grams lifted). So a session becomes set groups
with the reps split the way Joshua trained then (&quot;Body by Mark&quot;: 12 first, falling toward 6-8, even numbers) and
the average weight per rep on every set. Garmin&#39;s names are its own guesses: an explicit map turns them into
exercises, and fixes per day correct weights typed in the wrong unit.</p>
</dd>
<dt><a href="#module_csv">csv</a></dt>
<dd><p>A small CSV reader for exports (Strava&#39;s activities.csv): quoted fields may hold commas, quotes (&quot;&quot;) and newlines.</p>
</dd>
</dl>

## Constants

<dl>
<dt><a href="#PLAN_STYLES">PLAN_STYLES</a></dt>
<dd><p>How a person can say they train, in the app&#39;s fixed words: each has the sentence the model reads. A profile names
the words, so nobody&#39;s own text reaches the model (WP-35, design D6). WP-21 adds more styles here.</p>
</dd>
<dt><a href="#styleText">styleText</a> ⇒ <code>string</code></dt>
<dd><p>A profile&#39;s style words as the sentences the model reads. A word that isn&#39;t one of PLAN_STYLES is refused instead of
sent, and so is free text.</p>
</dd>
<dt><a href="#planRequest">planRequest</a> ⇒ <code>Object</code></dt>
<dd><p>What a plan request says about a person: the allowed fields of the context, and nothing else (WP-35, design D6 in
tm doc WP/security-design). The checks keep using the whole context, on the person&#39;s side.</p>
<p>Left out on purpose: every date (a last session is so many weeks ago, weeks are numbers), the names a person typed
(hideNames), their height, the no-gos (those exercises just aren&#39;t in the list), and whether they are cutting or
bulking (a week only says how fast weights may rise).</p>
</dd>
<dt><a href="#hideNames">hideNames</a> ⇒ <code><a href="#PlanContext">PlanContext</a></code></dt>
<dd><p>A plan context without the names a person typed: an exercise they made is &#39;custom exercise 1&#39; (its muscles say what
it is), and a machine goes by its equipment. Exercises from the shared catalog keep their names. The checks&#39; errors
name exercises and machines, so the errors a model reads come from this context too. WP-35, design D6.</p>
</dd>
<dt><a href="#logWorkout">logWorkout</a></dt>
<dd><p>Log a new workout entry. The weight is stored as entered, in the unit the equipment shows.</p>
</dd>
<dt><a href="#updateWorkout">updateWorkout</a></dt>
<dd><p>Update an existing workout entry - e.g. correcting the plan with what was actually done.</p>
</dd>
<dt><a href="#addExercise">addExercise</a></dt>
<dd><p>Add a new exercise, with the muscles it works (primary/secondary, by whatever rank you give). It&#39;s marked <code>custom</code>:
its name is the person&#39;s own text, so a plan request leaves it out (see planRequest).</p>
</dd>
<dt><a href="#exercise">exercise</a> ⇒ <code>function</code></dt>
<dd><p>A value that is the _id of the exercise with this name, once it&#39;s inserted: exercises&#39; ids are generated on insert
(json-fs-query&#39;s <code>auto</code> replaces any _id given), so rows refer to them through this.</p>
</dd>
<dt><a href="#muscle">muscle</a> ⇒ <code>function</code></dt>
<dd><p>A value that is the _id of the muscle with this key, once it&#39;s inserted (ids are generated, WP-60).</p>
</dd>
<dt><a href="#seedRows">seedRows</a></dt>
<dd><p>The rows every test database starts with: the app&#39;s original seed data (14 muscles, by key, 3 exercises each linked to one
muscle, and 6 workouts on 2024-06-02 and 2024-06-05). Fixed here, so tests never depend on the real database/,
which changes with every workout logged.</p>
</dd>
<dt><a href="#createTestDatabase">createTestDatabase</a> ⇒ <code>Promise.&lt;Object.&lt;string, Array.&lt;Object&gt;&gt;&gt;</code></dt>
<dd><p>Build a test database at destination: every record the real database has, with the same fields and keys (read
from its record files, so a schema change reaches the tests, then migrated), holding only the given rows. Configures
json-fs-query to use it.</p>
</dd>
<dt><a href="#createReads">createReads</a> ⇒ <code>Object</code></dt>
<dd><p>The app&#39;s reads, given the json-fs-query <code>query</code> and <code>quote</code> to run them with: Node&#39;s (workoutQueries.js, for the
API server and the tests) or the browser build&#39;s (browserReads.js, for the page, which reads database/ from its own
origin over fetch()). Reads need no server; only writes do.</p>
</dd>
<dt><a href="#musclePriority">musclePriority</a></dt>
<dd><p>Rank muscles by how much they need attention right now, from a real read of the database: every muscle (including
ones never worked at all), and every workout row with the muscles its exercise works.</p>
<p>Work is counted in weighted sets: a workout row&#39;s sets times the muscle&#39;s share of the exercise (rank / 100), so 3
sets of bench press give the mid and lower chest 3 and the front deltoid 1.5. A muscle counts as worked on a day
with at least WORKED_DAY_SETS weighted sets. It needs priority when it has recovered (RECOVERY_DAYS since it was
last worked, or never worked) and is still short of the weekly target in the last 7 days. Muscles needing priority
sort first, the biggest shortfall first, then the longest since worked.</p>
<p>A muscle split into regions (Pectorals: upper chest, mid and lower chest) is ranked by its regions, since exercises
link to those: the muscle itself isn&#39;t listed, and each region&#39;s name starts with the muscle&#39;s (<code>group</code> is the
muscle&#39;s name, for grouping).</p>
</dd>
<dt><a href="#localDate">localDate</a></dt>
<dd><p>A date as &#39;YYYY-MM-DD&#39; in the machine&#39;s own timezone - the shape every workout&#39;s date uses. Not
toISOString().slice(0, 10): that&#39;s the UTC date, which is already tomorrow in the evening anywhere
west of UTC (21:30 in Toronto is 01:30 UTC).</p>
</dd>
<dt><a href="#toBase64Url">toBase64Url</a> ⇒ <code>string</code></dt>
<dd><p>Bytes as base64url text with no padding (RFC 4648 section 5), safe in JSON and URLs.</p>
</dd>
<dt><a href="#fromBase64Url">fromBase64Url</a> ⇒ <code>Uint8Array</code></dt>
<dd><p>Base64url text (padding optional) back to bytes. Throws on anything that isn&#39;t base64url.</p>
</dd>
<dt><a href="#toBytes">toBytes</a> ⇒ <code>Uint8Array</code></dt>
<dd><p>A string as UTF-8 bytes; bytes are returned as they are.</p>
</dd>
<dt><a href="#fromUtf8">fromUtf8</a> ⇒ <code>string</code></dt>
<dd><p>UTF-8 bytes as a string.</p>
</dd>
<dt><a href="#toCrockford">toCrockford</a> ⇒ <code>string</code></dt>
<dd><p>Bytes as Crockford base32 in dash-separated groups of four: &quot;7ZQ4-K0D2-...&quot;. 32 bytes make 52 characters.</p>
</dd>
<dt><a href="#fromCrockford">fromCrockford</a> ⇒ <code>Uint8Array</code></dt>
<dd><p>Crockford base32 back to bytes, forgiving the way people copy codes: any case, spaces and dashes, O for 0, I and L
for 1. Throws on other characters, on the wrong length, or when the unused last bits aren&#39;t zero (a typo).</p>
</dd>
<dt><a href="#WRAP_KINDS">WRAP_KINDS</a> : <code>Array.&lt;string&gt;</code></dt>
<dd><p>The ways a data key can be wrapped (design D1, D2). &#39;passphrase&#39; joins with Argon2id and a field for its salt.</p>
</dd>
<dt><a href="#generateDataKey">generateDataKey</a> ⇒ <code>Promise.&lt;CryptoKey&gt;</code></dt>
<dd><p>A new random data key: AES-256-GCM, extractable so sign-up can wrap it (passkey, recovery key). After sign-up, use
the non-extractable key unwrapDataKey gives.</p>
</dd>
<dt><a href="#deriveWrappingKey">deriveWrappingKey</a> ⇒ <code>Promise.&lt;CryptoKey&gt;</code></dt>
<dd><p>The AES key that wraps a data key, from a secret (PRF output or recovery key) through HKDF-SHA-256.
The kind is in HKDF&#39;s info, so the same secret gives a different key for each kind.</p>
</dd>
<dt><a href="#wrapDataKey">wrapDataKey</a> ⇒ <code>Promise.&lt;{v: number, kind: string, iv: string, key: string}&gt;</code></dt>
<dd><p>The data key wrapped by a secret, for the server to store: <code>{ v, kind, iv, key }</code>. The user id is bound in as
additional data, so a wrap only unlocks for the account it was made for.</p>
</dd>
<dt><a href="#unwrapDataKey">unwrapDataKey</a> ⇒ <code>Promise.&lt;CryptoKey&gt;</code></dt>
<dd><p>The data key back from a wrap and its secret. Throws &quot;This secret doesn&#39;t unlock the data key&quot; for a wrong secret,
another user&#39;s wrap, or a changed wrap. The key can&#39;t be exported (so a script in the page can use it but not take
it away) unless <code>extractable</code> is true, which only adding a passkey needs (wrapDataKey exports it to wrap it).</p>
</dd>
<dt><a href="#formatRecoveryKey">formatRecoveryKey</a> ⇒ <code>Promise.&lt;string&gt;</code></dt>
<dd><p>A recovery key&#39;s text from its 32-byte secret: the secret and a 2-byte check (the start of its SHA-256) as 55
Crockford base32 characters in groups of four.</p>
</dd>
<dt><a href="#generateRecoveryKey">generateRecoveryKey</a> ⇒ <code>Promise.&lt;string&gt;</code></dt>
<dd><p>A new recovery key, as text to show once at sign-up (256 random bits plus the check).</p>
</dd>
<dt><a href="#recoveryKeySecret">recoveryKeySecret</a> ⇒ <code>Promise.&lt;Uint8Array&gt;</code></dt>
<dd><p>A recovery key as typed or pasted, back to the secret for wrapDataKey/unwrapDataKey (kind &#39;recovery&#39;). Forgives
case, spaces, dashes, O for 0 and I/L for 1. Throws on a wrong length or character, and &quot;This recovery key has a
typo&quot; when the check doesn&#39;t match, before any unwrap is tried.</p>
</dd>
<dt><a href="#encrypt">encrypt</a> ⇒ <code>Promise.&lt;{v: number, iv: string, data: string}&gt;</code></dt>
<dd><p>Bytes or a string encrypted with the data key: <code>{ v, iv, data }</code>. The context (what and where this record is) is
bound in as additional data and must be given again to decrypt.</p>
</dd>
<dt><a href="#decrypt">decrypt</a> ⇒ <code>Promise.&lt;Uint8Array&gt;</code></dt>
<dd><p>A box from encrypt() back to bytes. Throws &quot;This record can&#39;t be decrypted&quot; for the wrong key or context, or a
changed box.</p>
</dd>
<dt><a href="#generateInboxKeyPair">generateInboxKeyPair</a> ⇒ <code>Promise.&lt;CryptoKeyPair&gt;</code></dt>
<dd><p>A new inbox key pair (X25519). The public key goes to the server (exportInboxPublicKey); the private key is stored
wrapped by the data key (wrapInboxPrivateKey).</p>
</dd>
<dt><a href="#exportInboxPublicKey">exportInboxPublicKey</a> ⇒ <code>Promise.&lt;string&gt;</code></dt>
<dd><p>The inbox public key as base64url text (32 raw bytes), for the server.</p>
</dd>
<dt><a href="#wrapInboxPrivateKey">wrapInboxPrivateKey</a> ⇒ <code>Promise.&lt;{v: number, iv: string, key: string}&gt;</code></dt>
<dd><p>The inbox private key wrapped by the data key, for the server to store: <code>{ v, iv, key }</code>.</p>
</dd>
<dt><a href="#unwrapInboxPrivateKey">unwrapInboxPrivateKey</a> ⇒ <code>Promise.&lt;CryptoKey&gt;</code></dt>
<dd><p>The inbox private key back from its wrap (not extractable: it only opens inbox boxes).</p>
</dd>
<dt><a href="#seal">seal</a> ⇒ <code>Promise.&lt;{v: number, epk: string, iv: string, data: string}&gt;</code></dt>
<dd><p>Seal bytes or a string to a user&#39;s inbox public key: <code>{ v, epk, iv, data }</code>. Anyone with the public key can seal
(the server, as data arrives); only the private key opens it. A one-time key pair per box, so boxes don&#39;t link.</p>
</dd>
<dt><a href="#open">open</a> ⇒ <code>Promise.&lt;Uint8Array&gt;</code></dt>
<dd><p>Open an inbox box with the user&#39;s inbox keys. Throws &quot;This inbox box can&#39;t be opened&quot; for another user&#39;s key, the
wrong context, or a changed box (its one-time key included).</p>
</dd>
<dt><a href="#workout">workout</a> ⇒ <code>DomItem</code></dt>
<dd><p>Generates a table for a workout plan.</p>
</dd>
<dt><a href="#formatPlannedDay">formatPlannedDay</a> ⇒ <code>string</code></dt>
<dd><p>A planned day&#39;s heading: &quot;Monday 2026-12-14, week 2 (lighter)&quot;.</p>
</dd>
<dt><a href="#formatPlannedExercise">formatPlannedExercise</a> ⇒ <code>string</code></dt>
<dd><p>One planned exercise in a line, its weight in the viewer&#39;s unit and, when the equipment&#39;s unit differs, as planned
in brackets: &quot;Bench Press: 3x5 at 65.8 kg (145 lbs)&quot;. With no weight: &quot;Pull-ups: 2x8&quot;.</p>
</dd>
<dt><a href="#plannedDays">plannedDays</a> ⇒ <code>DomItem</code></dt>
<dd><p>The next planned days of the saved plan, each a heading and its exercises in order.</p>
</dd>
<dt><a href="#musclePriorityList">musclePriorityList</a> ⇒ <code>Object.&lt;DomItem&gt;</code></dt>
<dd><p>Generates a table ranking muscles by how much they need attention right now.</p>
</dd>
<dt><a href="#logWorkoutForm">logWorkoutForm</a> ⇒ <code>Object</code></dt>
<dd><p>Builds the log-workout form&#39;s DOM structure. No event wiring here - see exercisePicker.js&#39;s
own note on why that has to happen after this is attached into the real document and rendered.
The weight is entered in the unit the equipment shows (the unit picker starts on the exercise&#39;s last unit).</p>
</dd>
<dt><a href="#readFormValues">readFormValues</a></dt>
<dd><p>Reads the form&#39;s current field values, independent of which button triggered it. A hold&#39;s time (&#39;0:45&#39;, &#39;45s&#39;)
becomes seconds.</p>
</dd>
<dt><a href="#wireLogWorkoutFormEvents">wireLogWorkoutFormEvents</a></dt>
<dd><p>Wires the form&#39;s submit and update buttons - see logWorkoutForm&#39;s own note on timing.</p>
</dd>
<dt><a href="#formatLastSession">formatLastSession</a> ⇒ <code>string</code></dt>
<dd><p>A session in one line, its weight in the viewer&#39;s unit and, when the equipment&#39;s unit differs, the weight as
entered in brackets: &quot;Last time: 81.6 kg (180 lbs), 3x10 on 2024-06-05&quot;. A hold shows its time instead.</p>
</dd>
<dt><a href="#lastSessionDisplay">lastSessionDisplay</a> ⇒ <code>DomItem</code></dt>
<dd></dd>
<dt><a href="#exercisePicker">exercisePicker</a> ⇒ <code>Object</code></dt>
<dd><p>Builds the muscle -&gt; exercise picker&#39;s DOM structure. No event wiring here - fullAddEventListener
needs a complete parentItem chain up to the real document root (it throws otherwise), which a
freshly-built, not-yet-attached DomItem doesn&#39;t have yet. Call wireExercisePickerEvents once this
is attached into the real document and rendered.</p>
</dd>
<dt><a href="#wireExercisePickerEvents">wireExercisePickerEvents</a></dt>
<dd><p>Wires the picker&#39;s change events, once it&#39;s attached into the real document and rendered -
see exercisePicker&#39;s own note on why this can&#39;t happen at construction time.</p>
</dd>
<dt><a href="#detail">detail</a> ⇒ <code>DomItem</code></dt>
<dd><p>Generates a menu with the provided index as the currently selected item.</p>
</dd>
<dt><a href="#addExerciseForm">addExerciseForm</a> ⇒ <code>Object</code></dt>
<dd><p>Builds the add-exercise form&#39;s DOM structure. No event wiring here - see exercisePicker.js&#39;s
own note on why that has to happen after this is attached into the real document and rendered.
Primary and secondary are two separate multi-selects (rather than one picker with a per-muscle
rank) - a real exercise&#39;s muscles split cleanly into those two buckets, and a plain multi-select
needs no dynamic add/remove row UI to support picking several of each.</p>
</dd>
<dt><a href="#wireAddExerciseFormEvents">wireAddExerciseFormEvents</a></dt>
<dd><p>Wires the form&#39;s submit button - see addExerciseForm&#39;s own note on timing.</p>
</dd>
<dt><a href="#responsiveTable">responsiveTable</a> ⇒ <code>Object.&lt;DomItem&gt;</code></dt>
<dd><p>Generates a menu with the provided index as the currently selected item.</p>
</dd>
</dl>

## Functions

<dl>
<dt><a href="#weightAssignments">weightAssignments(weight, unit, [clear])</a> ⇒ <code>Array.&lt;string&gt;</code></dt>
<dd><p>A weight as query assignments: the amount as decimal text (json-fs-query has no decimal type) and its unit. An
empty or missing amount assigns nothing, unless <code>clear</code> is set (an update clearing the weight).</p>
</dd>
<dt><a href="#dayNumber">dayNumber(date)</a></dt>
<dd><p>A &#39;YYYY-MM-DD&#39; date as a whole day number, so two dates are compared as calendar days, never as moments: a
workout&#39;s date has no time of day, and new Date(&#39;YYYY-MM-DD&#39;) is midnight UTC, which in the evening west of UTC
is already more than a day before the local &quot;now&quot; (21:30 in Toronto counted yesterday&#39;s workout as 2 days ago).</p>
</dd>
</dl>

## Typedefs

<dl>
<dt><a href="#PlanExercise">PlanExercise</a> : <code>Object</code></dt>
<dd></dd>
<dt><a href="#Plan">Plan</a> : <code>Object</code></dt>
<dd></dd>
<dt><a href="#Goal">Goal</a> : <code>Object</code></dt>
<dd></dd>
<dt><a href="#ContextExercise">ContextExercise</a> : <code>Object</code></dt>
<dd></dd>
<dt><a href="#PlanContext">PlanContext</a> : <code>Object</code></dt>
<dd></dd>
</dl>

<a name="module_savePlan"></a>

## savePlan
Saving an accepted plan: the plan's weeks become dated rows in planned_workouts, one per exercise, under one row in
plans. Only a plan that passed every check is saved (generatePlan's status 'ok'); a newer plan replaces the active
one, so the page always shows a single plan.


* [savePlan](#module_savePlan)
    * [.dayDate](#module_savePlan.dayDate) ⇒ <code>string</code>
    * [.planRows](#module_savePlan.planRows) ⇒ <code>Object</code>
    * [.savePlan](#module_savePlan.savePlan) ⇒ <code>Promise.&lt;{plan: Object, workouts: number, replaced: number}&gt;</code>

<a name="module_savePlan.dayDate"></a>

### savePlan.dayDate ⇒ <code>string</code>
The date of a plan day: its week's Monday plus the day of the week (1 is Monday).

**Kind**: static constant of [<code>savePlan</code>](#module_savePlan)  
**Returns**: <code>string</code> - 'YYYY-MM-DD'  

| Param | Type | Description |
| --- | --- | --- |
| monday | <code>string</code> | 'YYYY-MM-DD' |
| dayOfWeek | <code>number</code> | 1 to 7 |

<a name="module_savePlan.planRows"></a>

### savePlan.planRows ⇒ <code>Object</code>
The rows a plan saves as, without touching the database.

**Kind**: static constant of [<code>savePlan</code>](#module_savePlan)  
**Returns**: <code>Object</code> - the plans row, and planned_workouts rows without plan_id (their
equipment_id is still the equipment's key, as the plan names it; savePlan stores its id)  

| Param | Type | Description |
| --- | --- | --- |
| options | <code>Object</code> |  |
| options.plan | <code>Object</code> | a plan that passed the checks (planSchema.js) |
| options.schedule | <code>Array.&lt;{week: number, startDate: string, kind: string}&gt;</code> | the plan context's schedule |
| options.goal | <code>Object</code> |  |
| [options.model] | <code>string</code> | which model wrote it |
| [options.created] | <code>string</code> | 'YYYY-MM-DD', today by default |

<a name="module_savePlan.savePlan"></a>

### savePlan.savePlan ⇒ <code>Promise.&lt;{plan: Object, workouts: number, replaced: number}&gt;</code>
Save a plan: the active plan (if any) becomes 'replaced', then the new plan and its workouts are written.

**Kind**: static constant of [<code>savePlan</code>](#module_savePlan)  

| Param | Type | Description |
| --- | --- | --- |
| query | <code>function</code> | json-fs-query's query, configured for the database |
| quote | <code>function</code> | json-fs-query's quote |
| options | <code>Object</code> | as planRows |

<a name="module_planSchema"></a>

## planSchema
The shape of a plan: what the model must return (as a JSON schema, for structured outputs) and what the checks
read. The schema holds only the shape (types, required fields, no extra fields); ranges and rules (sets, reps,
weights the equipment can make, weekly volume) are the checks' job (planChecks.js), so their errors can name the
exact field and the model can fix it.

A plan is weeks of training days. A day is placed by `dayOfWeek` (1 Monday to 7 Sunday), so the checks can see
rest between days; saving a plan turns these into future-dated workouts from its start date. LJS-2, 2026-11-26.

<a name="module_planSchema.planSchema"></a>

### planSchema.planSchema
The JSON schema of a plan, for the model's structured output.

**Kind**: static constant of [<code>planSchema</code>](#module_planSchema)  
<a name="module_planSchedule"></a>

## planSchedule
The shape of a plan's weeks, decided by code before the model sees anything: when each week starts, which
training phase it falls in (cut, maintain or bulk), and what kind of week it is. The model fills the weeks in;
the checks hold it to this schedule. LJS-2, 2026-11-27.

Kinds of week:
- `build`: normal training, weights climb.
- `lighter`: a planned easier week every `deloadEvery` weeks (Joshua's history dips about every 3-4 weeks, so plan
  it instead of hitting it). Fewer sets, no heavier than the last build week.
- `taper`: the week before the goal test. Fewer sets, weights may still climb a little.
- `test`: the last week, where the goal is tested.

Phases set the pace: strength climbs faster in a bulk than in a cut. A phase comes from the profile's calendar;
a week outside every phase is `maintain`.


* [planSchedule](#module_planSchedule)
    * _static_
        * [.PHASE_PACE](#module_planSchedule.PHASE_PACE)
        * [.parseDate](#module_planSchedule.parseDate) ⇒ <code>Date</code> \| <code>null</code>
        * [.planStart](#module_planSchedule.planStart) ⇒ <code>Date</code>
        * [.phaseOn](#module_planSchedule.phaseOn) ⇒ <code>string</code>
        * [.buildSchedule](#module_planSchedule.buildSchedule) ⇒ <code>Array.&lt;ScheduleWeek&gt;</code>
        * [.reachableMax](#module_planSchedule.reachableMax) ⇒ <code>number</code>
    * _inner_
        * [~isLighter(week, weeks, deloadEvery)](#module_planSchedule..isLighter) ⇒ <code>boolean</code>
        * [~ScheduleWeek](#module_planSchedule..ScheduleWeek) : <code>Object</code>

<a name="module_planSchedule.PHASE_PACE"></a>

### planSchedule.PHASE\_PACE
How fast strength can climb in each phase: `gainPerWeek` is how much the estimated max can grow a week (for
judging a goal), `maxJump` how much a lift's top weight may rise from one week to the next. Starting points, to
tune from real history (WP-12).

**Kind**: static constant of [<code>planSchedule</code>](#module_planSchedule)  
<a name="module_planSchedule.parseDate"></a>

### planSchedule.parseDate ⇒ <code>Date</code> \| <code>null</code>
A 'YYYY-MM-DD' date as local midnight, or null when it isn't a real date.

**Kind**: static constant of [<code>planSchedule</code>](#module_planSchedule)  

| Param | Type |
| --- | --- |
| text | <code>string</code> | 

<a name="module_planSchedule.planStart"></a>

### planSchedule.planStart ⇒ <code>Date</code>
The first day of a plan. With a start date (travel, a vacation), the Monday on or after it; without one, the
next Monday after today (a plan made on a Monday starts a week later, so there's time to read it).

**Kind**: static constant of [<code>planSchedule</code>](#module_planSchedule)  
**Returns**: <code>Date</code> - local midnight  

| Param | Type | Description |
| --- | --- | --- |
| today | <code>Date</code> |  |
| [startDate] | <code>string</code> | 'YYYY-MM-DD' |

<a name="module_planSchedule.phaseOn"></a>

### planSchedule.phaseOn ⇒ <code>string</code>
The phase on a date, from the profile's calendar; `maintain` when no phase covers it. Dates are 'YYYY-MM-DD'
and both ends count; a phase with no `to` runs on.

**Kind**: static constant of [<code>planSchedule</code>](#module_planSchedule)  

| Param | Type |
| --- | --- |
| phases | <code>Array.&lt;{phase: string, from: string, to: (string\|undefined)}&gt;</code> | 
| date | <code>string</code> | 

<a name="module_planSchedule.buildSchedule"></a>

### planSchedule.buildSchedule ⇒ <code>Array.&lt;ScheduleWeek&gt;</code>
The schedule for a plan of `weeks` weeks, starting on `startDate`'s Monday or the Monday after `today`.

**Kind**: static constant of [<code>planSchedule</code>](#module_planSchedule)  

| Param | Type | Description |
| --- | --- | --- |
| options | <code>Object</code> |  |
| options.weeks | <code>number</code> |  |
| options.profile | <code>GymProfile</code> | reads `deloadEvery` (default 4) and `phases` |
| options.today | <code>Date</code> |  |
| [options.startDate] | <code>string</code> | 'YYYY-MM-DD' |

<a name="module_planSchedule.reachableMax"></a>

### planSchedule.reachableMax ⇒ <code>number</code>
How far the estimated max can realistically climb over the schedule: each week adds its phase's gain.

**Kind**: static constant of [<code>planSchedule</code>](#module_planSchedule)  

| Param | Type |
| --- | --- |
| estimatedMax | <code>number</code> | 
| schedule | <code>Array.&lt;ScheduleWeek&gt;</code> | 

<a name="module_planSchedule..isLighter"></a>

### planSchedule~isLighter(week, weeks, deloadEvery) ⇒ <code>boolean</code>
Which weeks are lighter: every `deloadEvery`-th week, but none in the last three (the taper is light already,
and two light weeks in a row lose ground). Off when `deloadEvery` is 0, null or below 2.

**Kind**: inner method of [<code>planSchedule</code>](#module_planSchedule)  

| Param | Type | Description |
| --- | --- | --- |
| week | <code>number</code> | counts from 1 |
| weeks | <code>number</code> | the plan's length |
| deloadEvery | <code>number</code> \| <code>null</code> |  |

<a name="module_planSchedule..ScheduleWeek"></a>

### planSchedule~ScheduleWeek : <code>Object</code>
**Kind**: inner typedef of [<code>planSchedule</code>](#module_planSchedule)  
**Properties**

| Name | Type | Description |
| --- | --- | --- |
| week | <code>number</code> | counts from 1 |
| startDate | <code>string</code> | its Monday, 'YYYY-MM-DD' |
| phase | <code>string</code> | 'cut', 'maintain' or 'bulk' |
| kind | <code>string</code> | 'build', 'lighter', 'taper' or 'test' |

<a name="module_planPrompt"></a>

## planPrompt
What the model reads: the instructions (the system prompt) and the context, and the message for the fix round.
The rules in the instructions are written from the same numbers the checks use (LIMITS, and PHASE_PACE through the
request's maxRisePercent), so the prompt and the checks can't drift apart. LJS-2, 2026-11-27.

Caching: the instructions never change and the context is the same in both rounds, so the context block is
marked for the prompt cache and the fix round reads it from there.


* [planPrompt](#module_planPrompt)
    * [.planInstructions](#module_planPrompt.planInstructions) ⇒ <code>string</code>
    * [.buildPrompt](#module_planPrompt.buildPrompt) ⇒ <code>Object</code>
    * [.fixMessage](#module_planPrompt.fixMessage) ⇒ <code>Object</code>

<a name="module_planPrompt.planInstructions"></a>

### planPrompt.planInstructions ⇒ <code>string</code>
The system prompt: the job, then every rule the checks hold the plan to.

**Kind**: static constant of [<code>planPrompt</code>](#module_planPrompt)  
<a name="module_planPrompt.buildPrompt"></a>

### planPrompt.buildPrompt ⇒ <code>Object</code>
The first request: the instructions and the context, cut down to the fields a request may have (planRequest).

**Kind**: static constant of [<code>planPrompt</code>](#module_planPrompt)  

| Param | Type |
| --- | --- |
| context | [<code>PlanContext</code>](#PlanContext) | 

<a name="module_planPrompt.fixMessage"></a>

### planPrompt.fixMessage ⇒ <code>Object</code>
The fix round's message: the exact errors, and the whole plan again. The errors quote exercise names, so they must come
from checks on hideNames(context).

**Kind**: static constant of [<code>planPrompt</code>](#module_planPrompt)  
**Returns**: <code>Object</code> - a user message  

| Param | Type |
| --- | --- |
| errors | <code>Array.&lt;PlanError&gt;</code> | 

<a name="module_planModel"></a>

## planModel
The model behind one small interface, so the generator, the tests and later the evals don't care which model it
is (Claude now; maybe a cheaper specialised model later, compared by the same evals). LJS-2, 2026-11-27.

A plan model is `{name, propose({system, messages, schema})}`; `propose` resolves to
`{plan, content, usage, model}`: the parsed plan (null when the reply isn't JSON), the reply's content blocks
exactly as they came (the fix round sends them back unchanged), the token usage and the model that answered.


* [planModel](#module_planModel)
    * _static_
        * [.PlanModelError](#module_planModel.PlanModelError)
            * [new exports.PlanModelError(reason, message, [reply])](#new_module_planModel.PlanModelError_new)
        * [.PLANNER](#module_planModel.PLANNER)
        * [.claudePlanModel](#module_planModel.claudePlanModel) ⇒ <code>Object</code>
        * [.batchPlanModel](#module_planModel.batchPlanModel) ⇒ <code>Object</code>
        * [.fakePlanModel](#module_planModel.fakePlanModel) ⇒ <code>Object</code>
    * _inner_
        * [~parsePlan(text)](#module_planModel..parsePlan) ⇒ <code>Object</code> \| <code>null</code>
        * [~readReply(message, maxTokens)](#module_planModel..readReply) ⇒ <code>Object</code>

<a name="module_planModel.PlanModelError"></a>

### planModel.PlanModelError
Why a model gave no plan: it declined, ran out of room, or the request failed.

**Kind**: static class of [<code>planModel</code>](#module_planModel)  
<a name="new_module_planModel.PlanModelError_new"></a>

#### new exports.PlanModelError(reason, message, [reply])

| Param | Type | Description |
| --- | --- | --- |
| reason | <code>string</code> | 'refusal', 'max_tokens' or 'request' |
| message | <code>string</code> |  |
| [reply] | <code>Object</code> | when the model did answer (a decline, a reply cut off): what it cost |
| [reply.usage] | <code>Object</code> | the API's token usage |
| [reply.model] | <code>string</code> | the model that answered |

<a name="module_planModel.PLANNER"></a>

### planModel.PLANNER
The models a plan is asked of, from the LJS-2 evals (2026-12-07): Haiku first (about $0.02 a plan, passes most on
the first round), Opus at medium effort when Haiku gives no passing plan (it sometimes thinks past the token
limit). Comparisons and costs on LJS-2.

**Kind**: static constant of [<code>planModel</code>](#module_planModel)  
<a name="module_planModel.claudePlanModel"></a>

### planModel.claudePlanModel ⇒ <code>Object</code>
Claude as a plan model: structured output with the plan's schema, streamed (a 12-week plan is long), with the
server-side fallback turned on so a mistaken safety decline is retried on another model instead of failing.
Needs credentials in the environment (ANTHROPIC_API_KEY); the SDK is loaded only when a plan is asked for.

**Kind**: static constant of [<code>planModel</code>](#module_planModel)  

| Param | Type | Description |
| --- | --- | --- |
| [options] | <code>Object</code> |  |
| [options.client] | <code>Object</code> | an Anthropic client; injectable for tests |
| [options.model] | <code>string</code> |  |
| [options.effort] | <code>string</code> | 'low' to 'max' |
| [options.maxTokens] | <code>number</code> |  |
| [options.onProgress] | <code>function</code> | called as the reply comes in, with `{phase, characters}`: phase 'sent' (the request is out), 'thinking' or 'writing'; characters is how much of the plan has been written so far. A plan takes minutes, so this is how a caller shows it is still working. |

<a name="module_planModel.batchPlanModel"></a>

### planModel.batchPlanModel ⇒ <code>Object</code>
Claude through the Message Batches API: the same request at half the price, answered within minutes to hours
instead of as it's written. For the evals and other runs nobody waits on (a calibration plan overnight, WP-20).
Each `propose` sends a batch of one and polls until it ends, so several plans can run side by side. A batch can't
use the refusal fallback, so a mistaken decline fails the round ('refusal') instead of being retried.

**Kind**: static constant of [<code>planModel</code>](#module_planModel)  

| Param | Type | Description |
| --- | --- | --- |
| [options] | <code>Object</code> |  |
| [options.client] | <code>Object</code> | an Anthropic client; injectable for tests |
| [options.model] | <code>string</code> |  |
| [options.effort] | <code>string</code> |  |
| [options.maxTokens] | <code>number</code> |  |
| [options.pollSeconds] | <code>number</code> | how long to wait between checks on the batch |
| [options.onProgress] | <code>function</code> | called with `{phase, characters}` like claudePlanModel's: 'sent' once the batch is in, 'waiting' after each check that finds it still running |
| [options.wait] | <code>function</code> | waits the given milliseconds; injectable for tests |

<a name="module_planModel.fakePlanModel"></a>

### planModel.fakePlanModel ⇒ <code>Object</code>
A plan model that replies with the given plans in order, for tests and the evals' mocks. It records every
request it gets in `requests`.

**Kind**: static constant of [<code>planModel</code>](#module_planModel)  

| Param | Type | Description |
| --- | --- | --- |
| replies | <code>Array.&lt;(Object\|string)&gt;</code> | a plan, or a string for a reply that isn't JSON |

<a name="module_planModel..parsePlan"></a>

### planModel~parsePlan(text) ⇒ <code>Object</code> \| <code>null</code>
The plan from a reply's text, or null when it isn't JSON.

**Kind**: inner method of [<code>planModel</code>](#module_planModel)  

| Param | Type |
| --- | --- |
| text | <code>string</code> | 

<a name="module_planModel..readReply"></a>

### planModel~readReply(message, maxTokens) ⇒ <code>Object</code>
A finished reply as `propose` resolves it, or the PlanModelError for a decline or a reply cut off at the limit.

**Kind**: inner method of [<code>planModel</code>](#module_planModel)  

| Param | Type | Description |
| --- | --- | --- |
| message | <code>Object</code> | the API's message |
| maxTokens | <code>number</code> |  |

<a name="module_planFixture"></a>

## planFixture
A small gym and history for the plan tests (and later the evals' mocks): rows as the database holds them, a goal,
and a plan that passes every check, to break one rule at a time.


* [planFixture](#module_planFixture)
    * _static_
        * [.muscleId](#module_planFixture.muscleId) ⇒ <code>string</code>
        * [.equipmentId](#module_planFixture.equipmentId) ⇒ <code>string</code>
    * _inner_
        * [~EQUIPMENT](#module_planFixture..EQUIPMENT)

<a name="module_planFixture.muscleId"></a>

### planFixture.muscleId ⇒ <code>string</code>
A fixture muscle's id, from its key: ids are opaque in the database (UUIDs, WP-60), and distinct from the keys
here, so a test can tell whether code names a muscle by id or by key.

**Kind**: static constant of [<code>planFixture</code>](#module_planFixture)  

| Param | Type |
| --- | --- |
| key | <code>string</code> | 

<a name="module_planFixture.equipmentId"></a>

### planFixture.equipmentId ⇒ <code>string</code>
A fixture equipment row's id, from its key (as muscleId).

**Kind**: static constant of [<code>planFixture</code>](#module_planFixture)  

| Param | Type |
| --- | --- |
| key | <code>string</code> | 

<a name="module_planFixture..EQUIPMENT"></a>

### planFixture~EQUIPMENT
The equipment the fixture's rows and tests name, by key.

**Kind**: inner constant of [<code>planFixture</code>](#module_planFixture)  
<a name="module_planEvals"></a>

## planEvals
The eval set for the plan generator: a few goals, run through the real generator, graded by the same checks the
generator uses. One run answers: how often does a plan pass, on the first round or after the fix round, which
rules break most, and what it costs in tokens, dollars and minutes. Runs are saved, so a later change to the
rules can re-grade old plans without paying for new ones, and two models or effort levels can be compared on the
same cases. LJS-2, 2026-12-06.

In CI the evals run on fake models (planEvals.test.js); real runs are on demand with `npm run evals`, because
each case is a real model call (about $1 and a few minutes at high effort).


* [planEvals](#module_planEvals)
    * _static_
        * [.PRICES](#module_planEvals.PRICES)
        * [.EVAL_CASES](#module_planEvals.EVAL_CASES) : <code>Array.&lt;EvalCase&gt;</code>
        * [.goalFor](#module_planEvals.goalFor) ⇒ [<code>Goal</code>](#Goal)
        * [.previewCase](#module_planEvals.previewCase) ⇒ <code>Object</code>
        * [.runEvalCase](#module_planEvals.runEvalCase) ⇒ <code>Promise.&lt;EvalRecord&gt;</code>
        * [.usageCost](#module_planEvals.usageCost) ⇒ <code>number</code> \| <code>null</code>
        * [.gradeRecord](#module_planEvals.gradeRecord) ⇒ <code>EvalGrade</code>
        * [.summarize](#module_planEvals.summarize) ⇒ <code>Object</code>
        * [.formatGrades](#module_planEvals.formatGrades) ⇒ <code>string</code>
    * _inner_
        * [~localDate(date)](#module_planEvals..localDate) ⇒ <code>string</code>
        * [~timed(model, [seconds])](#module_planEvals..timed) ⇒ <code>Object</code>
        * [~grade(record, [rulesFor])](#module_planEvals..grade) ⇒ <code>EvalGrade</code>
        * [~EvalCase](#module_planEvals..EvalCase) : <code>Object</code>
        * [~EvalRecord](#module_planEvals..EvalRecord) : <code>Object</code>
        * [~EvalGrade](#module_planEvals..EvalGrade) : <code>Object</code>

<a name="module_planEvals.PRICES"></a>

### planEvals.PRICES
Dollars per million tokens, by model: input, output, cache writes (5-minute cache, 1.25x input) and cache reads.
From Anthropic's price list, 2026-12. Opus 4.8 is here because the refusal fallback can answer with it.

**Kind**: static constant of [<code>planEvals</code>](#module_planEvals)  
<a name="module_planEvals.EVAL_CASES"></a>

### planEvals.EVAL\_CASES : <code>Array.&lt;EvalCase&gt;</code>
The cases. Each names its exercise (the database's name) and what the generator should do with it: 'ok' (a plan
that passes every check) or 'goal-rejected' (an unrealistic goal, refused before any model call, so it costs
nothing). Goals are Joshua's lifts, from his history as of 2026-12-06; a case whose goal no longer fits his
numbers shows up in `npm run evals -- --dry-run`.

**Kind**: static constant of [<code>planEvals</code>](#module_planEvals)  
<a name="module_planEvals.goalFor"></a>

### planEvals.goalFor ⇒ [<code>Goal</code>](#Goal)
The goal a case asks for, with its exercise found by name or id.

**Kind**: static constant of [<code>planEvals</code>](#module_planEvals)  

| Param | Type |
| --- | --- |
| evalCase | <code>EvalCase</code> | 
| rows | <code>PlanRows</code> | 
| profile | <code>GymProfile</code> | 

<a name="module_planEvals.previewCase"></a>

### planEvals.previewCase ⇒ <code>Object</code>
What a case's goal looks like before any model call (free): the estimated max now, the max the goal needs, the
most the weeks can reach, and the goal check's errors. For `--dry-run`, to see that the cases still fit.

**Kind**: static constant of [<code>planEvals</code>](#module_planEvals)  

| Param | Type |
| --- | --- |
| evalCase | <code>EvalCase</code> | 
| options | <code>Object</code> | 
| options.rows | <code>PlanRows</code> | 
| options.profile | <code>GymProfile</code> | 
| [options.today] | <code>Date</code> | 

<a name="module_planEvals.runEvalCase"></a>

### planEvals.runEvalCase ⇒ <code>Promise.&lt;EvalRecord&gt;</code>
Runs one case through the real generator.

**Kind**: static constant of [<code>planEvals</code>](#module_planEvals)  

| Param | Type | Description |
| --- | --- | --- |
| evalCase | <code>EvalCase</code> |  |
| options | <code>Object</code> |  |
| options.rows | <code>PlanRows</code> |  |
| options.profile | <code>GymProfile</code> |  |
| options.model | <code>Object</code> |  |
| [options.fallback] | <code>Object</code> | asked when the model gives no passing plan |
| [options.effort] | <code>string</code> | recorded with the run, for comparing runs |
| [options.today] | <code>Date</code> |  |

<a name="module_planEvals.usageCost"></a>

### planEvals.usageCost ⇒ <code>number</code> \| <code>null</code>
What one model reply cost in dollars, or null for a model with no price here.

**Kind**: static constant of [<code>planEvals</code>](#module_planEvals)  

| Param | Type | Description |
| --- | --- | --- |
| usage | <code>Object</code> | the API's usage: input_tokens, output_tokens, cache_creation_input_tokens, cache_read_input_tokens |
| model | <code>string</code> |  |
| [batch] | <code>boolean</code> | through the Message Batches API: every token at half price |

<a name="module_planEvals.gradeRecord"></a>

### planEvals.gradeRecord ⇒ <code>EvalGrade</code>
Grades a run against the rules as they are now: each round's plan is checked again (no model call). Right after a
run this matches what the generator saw; after a rule changes, it shows how the old plans fare under the new rule.
The status is re-judged too: 'ok' when the last plan now passes, 'failed' when it doesn't.

**Kind**: static constant of [<code>planEvals</code>](#module_planEvals)  

| Param | Type |
| --- | --- |
| record | <code>EvalRecord</code> | 
| options | <code>Object</code> | 
| options.rows | <code>PlanRows</code> | 
| options.profile | <code>GymProfile</code> | 

<a name="module_planEvals.summarize"></a>

### planEvals.summarize ⇒ <code>Object</code>
The totals over a run's grades.

**Kind**: static constant of [<code>planEvals</code>](#module_planEvals)  
**Returns**: <code>Object</code> - - rules: [rule, errors] pairs, most first  

| Param | Type |
| --- | --- |
| grades | <code>Array.&lt;EvalGrade&gt;</code> | 

<a name="module_planEvals.formatGrades"></a>

### planEvals.formatGrades ⇒ <code>string</code>
The grades as a table, then the totals: what `npm run evals` prints and saves.

**Kind**: static constant of [<code>planEvals</code>](#module_planEvals)  

| Param | Type |
| --- | --- |
| grades | <code>Array.&lt;EvalGrade&gt;</code> | 

<a name="module_planEvals..localDate"></a>

### planEvals~localDate(date) ⇒ <code>string</code>
A local date as 'YYYY-MM-DD'.

**Kind**: inner method of [<code>planEvals</code>](#module_planEvals)  

| Param | Type |
| --- | --- |
| date | <code>Date</code> | 

<a name="module_planEvals..timed"></a>

### planEvals~timed(model, [seconds]) ⇒ <code>Object</code>
Wraps a plan model to time each call.

**Kind**: inner method of [<code>planEvals</code>](#module_planEvals)  

| Param | Type | Description |
| --- | --- | --- |
| model | <code>Object</code> |  |
| [seconds] | <code>Array.&lt;number&gt;</code> | where the times go: one list for the model and its fallback, in call order |

<a name="module_planEvals..grade"></a>

### planEvals~grade(record, [rulesFor]) ⇒ <code>EvalGrade</code>
Grades a run: the rounds' errors are counted by the rule that found them.

**Kind**: inner method of [<code>planEvals</code>](#module_planEvals)  

| Param | Type | Description |
| --- | --- | --- |
| record | <code>EvalRecord</code> |  |
| [rulesFor] | <code>function</code> | a round's errors by rule; by default re-checks the round's plan, given a context |

<a name="module_planEvals..EvalCase"></a>

### planEvals~EvalCase : <code>Object</code>
**Kind**: inner typedef of [<code>planEvals</code>](#module_planEvals)  
**Properties**

| Name | Type | Description |
| --- | --- | --- |
| id | <code>string</code> | short and unique; it names the saved file |
| exercise | <code>string</code> | the exercise's name (any case) or id |
| weight | <code>number</code> | in the profile's unit unless `unit` says otherwise |
| [unit] | <code>string</code> |  |
| reps | <code>number</code> |  |
| weeks | <code>number</code> |  |
| expect | <code>string</code> | 'ok' or 'goal-rejected' |

<a name="module_planEvals..EvalRecord"></a>

### planEvals~EvalRecord : <code>Object</code>
**Kind**: inner typedef of [<code>planEvals</code>](#module_planEvals)  
**Properties**

| Name | Type | Description |
| --- | --- | --- |
| case | <code>string</code> | the case's id |
| expect | <code>string</code> |  |
| goal | [<code>Goal</code>](#Goal) |  |
| today | <code>string</code> | 'YYYY-MM-DD', the day it ran (re-grading builds the context as of then) |
| model | <code>string</code> | the model asked |
| effort | <code>string</code> \| <code>null</code> |  |
| [batch] | <code>boolean</code> | asked through the Message Batches API (half price) |
| status | <code>string</code> | generatePlan's status |
| [reason] | <code>string</code> |  |
| [fallback] | <code>string</code> | the fallback model, when there was one |
| [fellBack] | <code>Object</code> | the first model's outcome, when the fallback was asked |
| errors | <code>Array.&lt;PlanError&gt;</code> | what generatePlan said was left |
| rounds | <code>Array.&lt;Object&gt;</code> | generatePlan's rounds (PlanRound), each with its seconds |
| seconds | <code>number</code> |  |

<a name="module_planEvals..EvalGrade"></a>

### planEvals~EvalGrade : <code>Object</code>
**Kind**: inner typedef of [<code>planEvals</code>](#module_planEvals)  
**Properties**

| Name | Type | Description |
| --- | --- | --- |
| case | <code>string</code> |  |
| expect | <code>string</code> |  |
| status | <code>string</code> |  |
| fellBack | <code>boolean</code> | the fallback model was asked |
| pass | <code>boolean</code> | the status is the one the case expects |
| firstRound | <code>boolean</code> \| <code>null</code> | the first plan passed every check (null with no model call) |
| rounds | <code>number</code> | model calls made |
| rules | <code>Object.&lt;string, number&gt;</code> | errors per rule over every round (only the rules that broke) |
| tokensIn | <code>number</code> | all input: uncached, cache writes and cache reads |
| tokensOut | <code>number</code> | thinking and the plan |
| cost | <code>number</code> \| <code>null</code> | dollars; null when a model has no price here |
| seconds | <code>number</code> |  |

<a name="module_planContext"></a>

## planContext
What a plan is built from, gathered by code (never by the model): the exercises this gym's equipment allows, each
with the muscles it works, its last session and an estimated one-rep max, plus the goal, the gym profile and the
muscles that need attention now, and the schedule of weeks (planSchedule.js). The checks use all of it; the model
only gets the fields in planRequest. LJS-2, 2026-11-26.


* [planContext](#module_planContext)
    * _static_
        * [.ASSISTED_START_REPS](#module_planContext.ASSISTED_START_REPS)
        * [.estimateMax](#module_planContext.estimateMax) ⇒ <code>number</code>
        * [.readPlanRows](#module_planContext.readPlanRows) ⇒ <code>Promise.&lt;PlanRows&gt;</code>
        * [.currentBodyweight](#module_planContext.currentBodyweight) ⇒ <code>Object</code> \| <code>null</code>
        * [.assistedStart](#module_planContext.assistedStart) ⇒ <code>Object</code> \| <code>null</code>
        * [.buildPlanContext](#module_planContext.buildPlanContext) ⇒ [<code>PlanContext</code>](#PlanContext)
    * _inner_
        * [~PlanRows](#module_planContext..PlanRows) : <code>Object</code>

<a name="module_planContext.ASSISTED_START_REPS"></a>

### planContext.ASSISTED\_START\_REPS
The reps an assisted exercise's starting counterweight is worked out for: hard sets of about 8.

**Kind**: static constant of [<code>planContext</code>](#module_planContext)  
<a name="module_planContext.estimateMax"></a>

### planContext.estimateMax ⇒ <code>number</code>
A one-rep max estimated from a set (Epley): weight x (1 + reps / 30); one rep is the weight itself.

**Kind**: static constant of [<code>planContext</code>](#module_planContext)  

| Param | Type |
| --- | --- |
| amount | <code>number</code> | 
| reps | <code>number</code> | 

<a name="module_planContext.readPlanRows"></a>

### planContext.readPlanRows ⇒ <code>Promise.&lt;PlanRows&gt;</code>
Every row a plan's context needs, read whole (joined in code, as reads.js does).

**Kind**: static constant of [<code>planContext</code>](#module_planContext)  

| Param | Type | Description |
| --- | --- | --- |
| query | <code>function</code> | json-fs-query's |

<a name="module_planContext.currentBodyweight"></a>

### planContext.currentBodyweight ⇒ <code>Object</code> \| <code>null</code>
The person's bodyweight on a day: the last entry on or before it, in the profile's unit, with its date. Without
entries, the profile's own bodyweight (no date), or null. WP-9, 2026-12-06.

**Kind**: static constant of [<code>planContext</code>](#module_planContext)  

| Param | Type | Description |
| --- | --- | --- |
| [bodyWeights] | <code>Array.&lt;Object&gt;</code> | body_weights rows: date, weight (as entered), unit |
| profile | <code>GymProfile</code> |  |
| todayText | <code>string</code> | 'YYYY-MM-DD' |

<a name="module_planContext.assistedStart"></a>

### planContext.assistedStart ⇒ <code>Object</code> \| <code>null</code>
Where an assisted exercise starts: the counterweight for about ASSISTED_START_REPS hard reps, from the person's
bodyweight and their rep max on the exercise it helps with. A max of R reps at bodyweight is a one-rep max of
about BW x (1 + R / 30) (Epley); r reps need BW x (1 + R / 30) / (1 + r / 30), and the machine makes up the rest.
Rounded to more help, never below its least. Null without a bodyweight or a rep max. WP-9, 2026-12-06.

**Kind**: static constant of [<code>planContext</code>](#module_planContext)  

| Param | Type | Description |
| --- | --- | --- |
| bodyweight | <code>Object</code> |  |
| repMax | <code>number</code> | on the unassisted exercise |
| load | <code>Equipment</code> | the assisted machine |

<a name="module_planContext.buildPlanContext"></a>

### planContext.buildPlanContext ⇒ [<code>PlanContext</code>](#PlanContext)
The context for one plan.

**Kind**: static constant of [<code>planContext</code>](#module_planContext)  

| Param | Type | Description |
| --- | --- | --- |
| options | <code>Object</code> |  |
| options.goal | [<code>Goal</code>](#Goal) |  |
| options.profile | <code>GymProfile</code> |  |
| options.rows | <code>PlanRows</code> |  |
| [options.today] | <code>Date</code> | injectable for testing; only its local date counts |

<a name="module_planContext..PlanRows"></a>

### planContext~PlanRows : <code>Object</code>
**Kind**: inner typedef of [<code>planContext</code>](#module_planContext)  
**Properties**

| Name | Type | Description |
| --- | --- | --- |
| muscles | <code>Array.&lt;Object&gt;</code> | each with its readable `key` (WP-60) |
| equipment | <code>Array.&lt;Object&gt;</code> | each with its readable `key` (WP-60) |
| exercises | <code>Array.&lt;Object&gt;</code> |  |
| exerciseMuscle | <code>Array.&lt;Object&gt;</code> |  |
| exerciseEquipment | <code>Array.&lt;Object&gt;</code> |  |
| workouts | <code>Array.&lt;Object&gt;</code> |  |
| [bodyWeights] | <code>Array.&lt;Object&gt;</code> | body_weights rows (WP-9) |

<a name="module_planChecks"></a>

## planChecks
The code that checks a plan: the model proposes, these decide. Every error names the exact field
(`weeks[1].days[0].exercises[2].weight`) and what's wrong with it, so one fix round can hand the model the list,
and the evals grade plans by the same checks. LJS-2, 2026-11-26.

How it reads: `checkPlan` lays the plan out flat once (every day and every exercise with its path), then runs
the rules in `PLAN_RULES`, one small function per rule, and collects their errors. To add a rule, write a function
and list it there. The limits are starting points, kept in `LIMITS` to tune from real plans.


* [planChecks](#module_planChecks)
    * _static_
        * [.ACTIVITY_MUSCLE_GROUPS](#module_planChecks.ACTIVITY_MUSCLE_GROUPS)
        * [.checkGoal](#module_planChecks.checkGoal) ⇒ <code>Array.&lt;PlanError&gt;</code>
        * [.PLAN_RULES](#module_planChecks.PLAN_RULES)
        * [.checkPlan](#module_planChecks.checkPlan) ⇒ <code>Array.&lt;PlanError&gt;</code>
        * [.checkPlanByRule](#module_planChecks.checkPlanByRule) ⇒ <code>Object.&lt;string, Array.&lt;PlanError&gt;&gt;</code>
        * [.formatErrors](#module_planChecks.formatErrors) ⇒ <code>string</code>
    * _inner_
        * [~layOut(plan, context)](#module_planChecks..layOut) ⇒ <code>PlanLayout</code>
        * [~weightedSetsByMuscleAndDay()](#module_planChecks..weightedSetsByMuscleAndDay) ⇒ <code>Map.&lt;string, Map.&lt;number, number&gt;&gt;</code>
        * [~weightedSetsByGroupAndDay()](#module_planChecks..weightedSetsByGroupAndDay) ⇒ <code>Map.&lt;string, Map.&lt;number, number&gt;&gt;</code>
        * [~setsByWeek()](#module_planChecks..setsByWeek)
        * [~harderBy()](#module_planChecks..harderBy)
        * [~topWeights()](#module_planChecks..topWeights)
        * [~buildWeekBefore()](#module_planChecks..buildWeekBefore)
        * [~weeksMatchGoal()](#module_planChecks..weeksMatchGoal)
        * [~weeksAreNumbered()](#module_planChecks..weeksAreNumbered)
        * [~daysFitTheWeek()](#module_planChecks..daysFitTheWeek)
        * [~weekdaysAreValid()](#module_planChecks..weekdaysAreValid)
        * [~daysHaveExercises()](#module_planChecks..daysHaveExercises)
        * [~exercisesAreKnown()](#module_planChecks..exercisesAreKnown)
        * [~setsAndRepsInRange()](#module_planChecks..setsAndRepsInRange)
        * [~repsWithinMax()](#module_planChecks..repsWithinMax)
        * [~assistedRepsCapped()](#module_planChecks..assistedRepsCapped)
        * [~weightsFitEquipment()](#module_planChecks..weightsFitEquipment)
        * [~sessionsFitTheTime()](#module_planChecks..sessionsFitTheTime)
        * [~mustIncludesEveryWeek()](#module_planChecks..mustIncludesEveryWeek)
        * [~weeklySetsPerMuscle()](#module_planChecks..weeklySetsPerMuscle)
        * [~restBetweenHardDays()](#module_planChecks..restBetweenHardDays)
        * [~daysAreTrainingDays()](#module_planChecks..daysAreTrainingDays)
        * [~sessionsStartRight()](#module_planChecks..sessionsStartRight)
        * [~goalLiftFirst()](#module_planChecks..goalLiftFirst)
        * [~musclesWorkedEnoughDays()](#module_planChecks..musclesWorkedEnoughDays)
        * [~otherTrainingRested()](#module_planChecks..otherTrainingRested)
        * [~weightsRiseGradually()](#module_planChecks..weightsRiseGradually)
        * [~lighterWeeksAreLighter()](#module_planChecks..lighterWeeksAreLighter)
        * [~lastWeekTestsGoal()](#module_planChecks..lastWeekTestsGoal)
        * [~goalLiftKeepsClimbing()](#module_planChecks..goalLiftKeepsClimbing)
        * [~goalLiftDaysDiffer()](#module_planChecks..goalLiftDaysDiffer)
        * [~PlanError](#module_planChecks..PlanError) : <code>Object</code>
        * [~PlanLayout](#module_planChecks..PlanLayout) : <code>Object</code>

<a name="module_planChecks.ACTIVITY_MUSCLE_GROUPS"></a>

### planChecks.ACTIVITY\_MUSCLE\_GROUPS
The muscle groups (muscle keys) each kind of other training uses: on its day and the day before, none is
worked hard, so a run starts on recovered legs. Calves, glutes, hamstrings and quadriceps.

**Kind**: static constant of [<code>planChecks</code>](#module_planChecks)  
<a name="module_planChecks.checkGoal"></a>

### planChecks.checkGoal ⇒ <code>Array.&lt;PlanError&gt;</code>
Whether a goal can be planned for: its exercise is one this gym allows, and it's a strength goal v1 handles in a
realistic time.

**Kind**: static constant of [<code>planChecks</code>](#module_planChecks)  

| Param | Type |
| --- | --- |
| goal | [<code>Goal</code>](#Goal) | 
| context | [<code>PlanContext</code>](#PlanContext) | 

<a name="module_planChecks.PLAN_RULES"></a>

### planChecks.PLAN\_RULES
Every rule a plan must pass, in the order their errors are listed: the plan's shape, then each exercise, then
each session and week, then progress over the weeks.

**Kind**: static constant of [<code>planChecks</code>](#module_planChecks)  
<a name="module_planChecks.checkPlan"></a>

### planChecks.checkPlan ⇒ <code>Array.&lt;PlanError&gt;</code>
Every problem with a plan, or none.

**Kind**: static constant of [<code>planChecks</code>](#module_planChecks)  

| Param | Type |
| --- | --- |
| plan | [<code>Plan</code>](#Plan) | 
| context | [<code>PlanContext</code>](#PlanContext) | 

<a name="module_planChecks.checkPlanByRule"></a>

### planChecks.checkPlanByRule ⇒ <code>Object.&lt;string, Array.&lt;PlanError&gt;&gt;</code>
Every problem with a plan, by the rule that found it (every rule is listed, with no errors when it passes): the
evals count which rules a model breaks most.

**Kind**: static constant of [<code>planChecks</code>](#module_planChecks)  

| Param | Type |
| --- | --- |
| plan | [<code>Plan</code>](#Plan) | 
| context | [<code>PlanContext</code>](#PlanContext) | 

<a name="module_planChecks.formatErrors"></a>

### planChecks.formatErrors ⇒ <code>string</code>
Errors as the list handed back to the model in the fix round: one line each, the field first.

**Kind**: static constant of [<code>planChecks</code>](#module_planChecks)  

| Param | Type |
| --- | --- |
| errors | <code>Array.&lt;PlanError&gt;</code> | 

<a name="module_planChecks..layOut"></a>

### planChecks~layOut(plan, context) ⇒ <code>PlanLayout</code>
The plan as flat lists, each entry with its path, so every rule is a simple loop.

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  

| Param | Type |
| --- | --- |
| plan | [<code>Plan</code>](#Plan) | 
| context | [<code>PlanContext</code>](#PlanContext) | 

<a name="module_planChecks..weightedSetsByMuscleAndDay"></a>

### planChecks~weightedSetsByMuscleAndDay() ⇒ <code>Map.&lt;string, Map.&lt;number, number&gt;&gt;</code>
Weighted sets per muscle per day: each exercise's sets times the muscle's share of it (3 sets of bench at 50%
triceps is 1.5 for triceps).

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  
**Returns**: <code>Map.&lt;string, Map.&lt;number, number&gt;&gt;</code> - muscleId -> dayNumber -> weighted sets  
<a name="module_planChecks..weightedSetsByGroupAndDay"></a>

### planChecks~weightedSetsByGroupAndDay() ⇒ <code>Map.&lt;string, Map.&lt;number, number&gt;&gt;</code>
Weighted sets per muscle group per day (a group's muscles added up: upper and lower chest are Pectorals).

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  
**Returns**: <code>Map.&lt;string, Map.&lt;number, number&gt;&gt;</code> - groupId -> dayNumber -> weighted sets  
<a name="module_planChecks..setsByWeek"></a>

### planChecks~setsByWeek()
All the sets planned in each week, by week index.

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  
<a name="module_planChecks..harderBy"></a>

### planChecks~harderBy()
How much harder one weight is than another on this equipment: the difference in weight, turned around on an
assisted machine (less counterweight is harder). Positive: `weight` is harder than `than`.

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  
<a name="module_planChecks..topWeights"></a>

### planChecks~topWeights()
The hardest entry of each loaded lift in each week (the heaviest, or on an assisted machine the least
counterweight): exerciseId -> weekIndex -> entry.

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  
<a name="module_planChecks..buildWeekBefore"></a>

### planChecks~buildWeekBefore()
The index of the last build week before this one, or -1.

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  
<a name="module_planChecks..weeksMatchGoal"></a>

### planChecks~weeksMatchGoal()
The plan has as many weeks as the goal.

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  
<a name="module_planChecks..weeksAreNumbered"></a>

### planChecks~weeksAreNumbered()
Weeks are numbered 1, 2, 3, ... in order.

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  
<a name="module_planChecks..daysFitTheWeek"></a>

### planChecks~daysFitTheWeek()
No week has more training days than the profile allows.

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  
<a name="module_planChecks..weekdaysAreValid"></a>

### planChecks~weekdaysAreValid()
Each day is a weekday from 1 (Monday) to 7 (Sunday), once per week.

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  
<a name="module_planChecks..daysHaveExercises"></a>

### planChecks~daysHaveExercises()
Every training day has at least one exercise.

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  
<a name="module_planChecks..exercisesAreKnown"></a>

### planChecks~exercisesAreKnown()
Every exercise is one from the context (which already leaves out the no-gos), and not on the no-go list.

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  
<a name="module_planChecks..setsAndRepsInRange"></a>

### planChecks~setsAndRepsInRange()
Sets and reps are whole numbers in range; the profile can narrow the sets (setsPerExercise).

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  
<a name="module_planChecks..repsWithinMax"></a>

### planChecks~repsWithinMax()
A bodyweight exercise with a known rep max (profile.repMaxes) is planned at what the person can do: one set at most
the max, and with 2+ sets at most 85% of it (rounded down), since every set has the same reps and the later ones
come tired. A max of 12 pull-ups allows 1 x 12 or 2 x 10, not 2 x 12. Past it, the way on is assisted reps (a
counterweight machine), not more reps than the person has.

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  
<a name="module_planChecks..assistedRepsCapped"></a>

### planChecks~assistedRepsCapped()
Assisted work has a rep ceiling: past it, the way on is less counterweight, not more reps. Without one a plan can
sit at the least help and climb to 2 x 22 (the first real run did, on assisted dips), which builds endurance, not
the strength to do the exercise without help. LJS-2, 2026-12-06.

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  
<a name="module_planChecks..weightsFitEquipment"></a>

### planChecks~weightsFitEquipment()
A loaded exercise names its equipment and has a weight that equipment can make (the error says the nearest it
can); a bodyweight exercise has neither. One that can take added weight (dips on a belt) is either: bodyweight, or
its added equipment with a weight it can make.

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  
<a name="module_planChecks..sessionsFitTheTime"></a>

### planChecks~sessionsFitTheTime()
A day's sets fit in the session: a warm-up, then each set with its rest.

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  
<a name="module_planChecks..mustIncludesEveryWeek"></a>

### planChecks~mustIncludesEveryWeek()
Every must-include exercise is in every week.

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  
<a name="module_planChecks..weeklySetsPerMuscle"></a>

### planChecks~weeklySetsPerMuscle()
No muscle gets more than the weekly limit of weighted sets in any week.

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  
<a name="module_planChecks..restBetweenHardDays"></a>

### planChecks~restBetweenHardDays()
A muscle worked hard one day gets the next day off from hard work (also from a Sunday into the next Monday).

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  
<a name="module_planChecks..daysAreTrainingDays"></a>

### planChecks~daysAreTrainingDays()
When the profile names its training days, every day is one of them.

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  
<a name="module_planChecks..sessionsStartRight"></a>

### planChecks~sessionsStartRight()
When the profile names a first exercise, every session starts with it.

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  
<a name="module_planChecks..goalLiftFirst"></a>

### planChecks~goalLiftFirst()
On a day with the goal lift, it comes first: only the profile's first exercise (a warm-up, like Joshua's pull-ups)
may come before it. Nothing tires its muscles before the lift the plan is building (no pre-fatigue).

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  
<a name="module_planChecks..musclesWorkedEnoughDays"></a>

### planChecks~musclesWorkedEnoughDays()
When the profile asks for it, every muscle group the gym's exercises work gets at least one weighted set on that
many days of each week (the test week is left out: it's for the test).

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  
<a name="module_planChecks..otherTrainingRested"></a>

### planChecks~otherTrainingRested()
Other training (a run on Wednesday) starts recovered: the muscle groups it uses aren't worked hard that day or the
day before.

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  
<a name="module_planChecks..weightsRiseGradually"></a>

### planChecks~weightsRiseGradually()
Each lift's top weight rises at most its phase's jump a week (10% in a bulk, 5% in a cut; or one step of its
equipment, when that's more), starting from its last logged session. A lighter week isn't the baseline for the
week after it: the climb carries on from the build week before. Dropping is always fine.

An assisted machine climbs the other way: its counterweight drops at most one step a week (a share of a
counterweight isn't a share of the effort), and more help is always fine. With no last session, it starts from
its starting point (the counterweight from bodyweight and rep max).

Added weight (a dip belt) climbs by the total: bodyweight plus the belt rises at most the phase's jump (or one
step), from the last session, which counts as no added weight when it had none. Without a bodyweight, only from a
last session with added weight, by the belt alone.

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  
<a name="module_planChecks..lighterWeeksAreLighter"></a>

### planChecks~lighterWeeksAreLighter()
A lighter week has at most 60% of the sets of the build week before it, and no lift harder than in that week (not
heavier, or on an assisted machine not less counterweight). The taper week has at most 70% of the sets (its weights
follow the usual climb).

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  
<a name="module_planChecks..lastWeekTestsGoal"></a>

### planChecks~lastWeekTestsGoal()
The last week tests the goal: its lift for the goal's reps, at the goal's weight (rounded to the equipment) or more.

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  
<a name="module_planChecks..goalLiftKeepsClimbing"></a>

### planChecks~goalLiftKeepsClimbing()
The goal lift keeps climbing: its top weight stays the same for at most 2 build weeks in a row (lighter and taper
weeks break the run). Catches plans that reach the goal weight early and then sit there.

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  
<a name="module_planChecks..goalLiftDaysDiffer"></a>

### planChecks~goalLiftDaysDiffer()
When the goal lift is on more than one day of a build week, the days aren't copies: they differ in weight, sets or
reps (a heavier day and a lighter or higher-rep day).

**Kind**: inner method of [<code>planChecks</code>](#module_planChecks)  
<a name="module_planChecks..PlanError"></a>

### planChecks~PlanError : <code>Object</code>
**Kind**: inner typedef of [<code>planChecks</code>](#module_planChecks)  
**Properties**

| Name | Type | Description |
| --- | --- | --- |
| path | <code>string</code> | the field, e.g. 'weeks[1].days[0].exercises[2].weight'; '' for the plan as a whole |
| message | <code>string</code> |  |

<a name="module_planChecks..PlanLayout"></a>

### planChecks~PlanLayout : <code>Object</code>
**Kind**: inner typedef of [<code>planChecks</code>](#module_planChecks)  
**Properties**

| Name | Type | Description |
| --- | --- | --- |
| weeks | <code>Array.&lt;Object&gt;</code> | the plan's weeks (none when it has none) |
| days | <code>Array.&lt;{path: string, weekIndex: number, day: Object, dayNumber: number}&gt;</code> | dayNumber counts from the plan's first Monday (week 2's Monday is 8), so rest between days is a subtraction |
| items | <code>Array.&lt;{path: string, weekIndex: number, dayNumber: number, item: Object, exercise: (Object\|undefined)}&gt;</code> | every exercise in the plan, with its exercise from the context (undefined when the id isn't one) |

<a name="module_gymProfile"></a>

## gymProfile
The gym a plan is built for: which equipment there is, the weights each piece can actually be set to, and the
days and time there are to train. A plan's weights must be ones the equipment can make (a barbell can't hold 137
lbs with 2.5 lb plates), so every weight is rounded to its equipment's steps.

A loaded piece of equipment is `{unit, min, step, max}`: it makes min, min + step, min + 2 x step, ... up to max
(no max: no limit). A barbell with a 45 lb bar and 2.5 lb plates is min 45, step 5 (one plate a side). Equipment
with no weight of its own (a bench, a pull-up bar) is `{}`.

An assisted machine (`assisted: true`) runs backwards: its weight is a counterweight that helps, so less is harder.
Plans progress it down, not up. LJS-2, 2026-11-26; assisted 2026-11-28.


* [gymProfile](#module_gymProfile)
    * _static_
        * [.joshuaProfile](#module_gymProfile.joshuaProfile) : <code>GymProfile</code>
        * [.loadFor](#module_gymProfile.loadFor) ⇒ <code>Object</code> \| <code>null</code>
        * [.isAssisted](#module_gymProfile.isAssisted) ⇒ <code>boolean</code>
        * [.isLoaded](#module_gymProfile.isLoaded) ⇒ <code>boolean</code>
        * [.roundToEquipment](#module_gymProfile.roundToEquipment) ⇒ <code>Object</code>
        * [.canMake](#module_gymProfile.canMake) ⇒ <code>boolean</code>
    * _inner_
        * [~Equipment](#module_gymProfile..Equipment) : <code>Object</code>
        * [~Machine](#module_gymProfile..Machine) : <code>Object</code>
        * [~GymProfile](#module_gymProfile..GymProfile) : <code>Object</code>

<a name="module_gymProfile.joshuaProfile"></a>

### gymProfile.joshuaProfile : <code>GymProfile</code>
Joshua's gym and week, from his notes on 2026-11-27 (the full list, with what's still unknown, is in tm:
WP/equipment). The equipment is named by its key in database/equipment (WP-60).

- Weights are pin-only: a stack's add-on (a 5 lb dial or slider) is a real option on the day, but plans don't
  rely on it ("the full pin step feels like a real weight"). Add-ons are listed in `addOns` for later.
- The barbell steps by 10: 5 lb plates (one a side) are the smallest the gym reliably has.
- Machines differ, so the ones he uses have their own entry in `machines` (by exercise id); the rest use the
  general `machine` and `cable_machine` values, which are guesses.
- No weighted chin-ups (the cause of his brachialis injury): pull-up bar exercises take no weight in a plan.
- Past his pull-up max, the way on is the assisted pull-up/dip machine (it took him from 3-5 pull-ups to 12):
  counterweight in steps of 10, plus a +5.

**Kind**: static constant of [<code>gymProfile</code>](#module_gymProfile)  
<a name="module_gymProfile.loadFor"></a>

### gymProfile.loadFor ⇒ <code>Object</code> \| <code>null</code>
What takes the weight in an exercise, and the weights it makes: its own machine when the profile has one,
otherwise the first of its equipment that takes a weight. Null for a bodyweight exercise.

**Kind**: static constant of [<code>gymProfile</code>](#module_gymProfile)  
**Returns**: <code>Object</code> \| <code>null</code> - load has `name` too for a machine  

| Param | Type | Description |
| --- | --- | --- |
| profile | <code>GymProfile</code> |  |
| exerciseId | <code>string</code> |  |
| equipmentIds | <code>Array.&lt;string&gt;</code> | the equipment the exercise needs |

<a name="module_gymProfile.isAssisted"></a>

### gymProfile.isAssisted ⇒ <code>boolean</code>
Whether the equipment's weight helps instead of loads (an assisted pull-up machine): less weight is harder.

**Kind**: static constant of [<code>gymProfile</code>](#module_gymProfile)  

| Param | Type |
| --- | --- |
| equipment | <code>Equipment</code> | 

<a name="module_gymProfile.isLoaded"></a>

### gymProfile.isLoaded ⇒ <code>boolean</code>
Whether the equipment takes a weight (a barbell, a machine) or not (a bench).

**Kind**: static constant of [<code>gymProfile</code>](#module_gymProfile)  

| Param | Type |
| --- | --- |
| equipment | <code>Equipment</code> | 

<a name="module_gymProfile.roundToEquipment"></a>

### gymProfile.roundToEquipment ⇒ <code>Object</code>
The nearest weight the equipment can make, in its own unit; a weight in another unit is converted first.
Below its lightest it's the lightest, above its heaviest the heaviest.

**Kind**: static constant of [<code>gymProfile</code>](#module_gymProfile)  

| Param | Type | Description |
| --- | --- | --- |
| weight | <code>Object</code> |  |
| equipment | <code>Equipment</code> | loaded |

<a name="module_gymProfile.canMake"></a>

### gymProfile.canMake ⇒ <code>boolean</code>
Whether the equipment can make exactly this weight, in its own unit.

**Kind**: static constant of [<code>gymProfile</code>](#module_gymProfile)  

| Param | Type | Description |
| --- | --- | --- |
| weight | <code>Object</code> |  |
| equipment | <code>Equipment</code> | loaded |

<a name="module_gymProfile..Equipment"></a>

### gymProfile~Equipment : <code>Object</code>
**Kind**: inner typedef of [<code>gymProfile</code>](#module_gymProfile)  
**Properties**

| Name | Type | Description |
| --- | --- | --- |
| [unit] | <code>string</code> | 'kg' or 'lbs'; only loaded equipment has one |
| [min] | <code>number</code> | the lightest weight it makes |
| [step] | <code>number</code> | the smallest change in weight |
| [max] | <code>number</code> | the heaviest weight it makes (none: no limit) |
| [addOns] | <code>Array.&lt;number&gt;</code> | small weights that go on top (a 5 lb dial); listed, not used by plans yet |
| [assisted] | <code>boolean</code> | the weight is a counterweight that helps (an assisted pull-up machine): less is harder |

<a name="module_gymProfile..Machine"></a>

### gymProfile~Machine : <code>Object</code>
**Kind**: inner typedef of [<code>gymProfile</code>](#module_gymProfile)  
**Properties**

| Name | Type | Description |
| --- | --- | --- |
| equipment | <code>string</code> | the equipment id it counts as (machine, cable_machine) |
| name | <code>string</code> | what it is, for people and the model |
| unit | <code>string</code> |  |
| min | <code>number</code> |  |
| step | <code>number</code> |  |
| [max] | <code>number</code> |  |
| [addOns] | <code>Array.&lt;number&gt;</code> |  |
| [assisted] | <code>boolean</code> |  |

<a name="module_gymProfile..GymProfile"></a>

### gymProfile~GymProfile : <code>Object</code>
**Kind**: inner typedef of [<code>gymProfile</code>](#module_gymProfile)  
**Properties**

| Name | Type | Description |
| --- | --- | --- |
| unit | <code>string</code> | the unit plans are shown in |
| daysPerWeek | <code>number</code> | most training days in a week |
| [trainingDays] | <code>Array.&lt;number&gt;</code> | the only weekdays to train on (1 Monday to 7 Sunday); any day when absent |
| sessionMinutes | <code>number</code> | longest session |
| [style] | <code>Array.&lt;string&gt;</code> | how the person trains, in the app's fixed words (PLAN_STYLES in planRequest/styleText.js) |
| [setsPerExercise] | <code>Object</code> | sets an exercise may have (the general limits when absent) |
| [minDaysPerMuscle] | <code>number</code> | days a week every muscle group is worked (a lighter or taper week too; not the test week) |
| [firstExercise] | <code>string</code> | an exercise id every session starts with |
| [otherTraining] | <code>Array.&lt;{dayOfWeek: number, activity: string}&gt;</code> | other training on fixed weekdays (a 'run'); the muscles it uses aren't worked hard on that day or the day before |
| [repMaxes] | <code>Object.&lt;string, number&gt;</code> | by exercise id: the most reps the person can do in one set of a bodyweight exercise; plans stay within it (past it, the way on is assisted reps) |
| [machines] | <code>Object.&lt;string, Machine&gt;</code> | by exercise id: the weights that exercise's machine makes, when it differs from its equipment's general values |
| [addedWeight] | <code>Object.&lt;string, Machine&gt;</code> | by exercise id: weight that can be added to a bodyweight exercise (a dip belt); the exercise is done with it or without it (weight null) |
| [assistedVersions] | <code>Object.&lt;string, string&gt;</code> | assisted exercise id -> the bodyweight exercise it helps with |
| bodyweight | <code>Object</code> \| <code>null</code> | a fallback when there are no body_weights entries |
| [height] | <code>Object</code> \| <code>null</code> | as entered ('cm' or 'in') |
| equipment | <code>Object.&lt;string, Equipment&gt;</code> | by equipment id; missing means the gym doesn't have it |
| mustInclude | <code>Array.&lt;string&gt;</code> | exercise ids |
| avoid | <code>Array.&lt;string&gt;</code> | exercise ids |
| [prefer] | <code>Array.&lt;string&gt;</code> | exercise ids to pick over others that work the same muscles (guidance for the model, not a check) |
| [deloadEvery] | <code>number</code> \| <code>null</code> | a lighter week every this many weeks (default 4; 0 or null: none) |
| [phases] | <code>Array.&lt;{phase: string, from: string, to: (string\|undefined)}&gt;</code> | 'cut', 'maintain' or 'bulk' from one date to another ('YYYY-MM-DD', both ends included); a date outside them is maintain |

<a name="module_generatePlan"></a>

## generatePlan
The plan generator: the model proposes, code checks. Build the context, check the goal (an unrealistic goal never
reaches the model), ask for a plan, check it, and when it breaks rules send the exact errors back for one fix
round. The result says what happened in every round, for the evals and for showing why a plan was refused.
LJS-2, 2026-11-27.


* [generatePlan](#module_generatePlan)
    * _static_
        * [.generatePlan](#module_generatePlan.generatePlan) ⇒ <code>Promise.&lt;PlanResult&gt;</code>
    * _inner_
        * [~attempt()](#module_generatePlan..attempt) ⇒ <code>Promise.&lt;{status: string, reason: (string\|undefined), plan: (Plan\|null), errors: Array.&lt;PlanError&gt;}&gt;</code>
        * [~PlanRound](#module_generatePlan..PlanRound) : <code>Object</code>
        * [~PlanResult](#module_generatePlan..PlanResult) : <code>Object</code>

<a name="module_generatePlan.generatePlan"></a>

### generatePlan.generatePlan ⇒ <code>Promise.&lt;PlanResult&gt;</code>
A plan for one goal. With a fallback model, a first model that gives no passing plan (it runs out of room,
declines, or still breaks rules after the fix round) hands the goal to the fallback, which starts fresh: a cheap
model first, a stronger one only when needed.

**Kind**: static constant of [<code>generatePlan</code>](#module_generatePlan)  

| Param | Type | Description |
| --- | --- | --- |
| options | <code>Object</code> |  |
| options.goal | [<code>Goal</code>](#Goal) |  |
| options.profile | <code>GymProfile</code> |  |
| options.rows | <code>PlanRows</code> |  |
| options.model | <code>Object</code> | see planModel.js |
| [options.fallback] | <code>Object</code> | asked when the model gives no passing plan |
| [options.today] | <code>Date</code> |  |
| [options.fixRounds] | <code>number</code> | how many times errors go back to a model (default 1) |

<a name="module_generatePlan..attempt"></a>

### generatePlan~attempt() ⇒ <code>Promise.&lt;{status: string, reason: (string\|undefined), plan: (Plan\|null), errors: Array.&lt;PlanError&gt;}&gt;</code>
One model's try: the first request and up to `fixRounds` fix rounds. Every call goes into `rounds`.

**Kind**: inner method of [<code>generatePlan</code>](#module_generatePlan)  
<a name="module_generatePlan..PlanRound"></a>

### generatePlan~PlanRound : <code>Object</code>
**Kind**: inner typedef of [<code>generatePlan</code>](#module_generatePlan)  
**Properties**

| Name | Type | Description |
| --- | --- | --- |
| plan | [<code>Plan</code>](#Plan) \| <code>null</code> | null when the reply wasn't JSON, or when the call failed |
| errors | <code>Array.&lt;PlanError&gt;</code> |  |
| usage | <code>Object</code> \| <code>null</code> | the tokens it cost (a reply cut off at the limit still costs them) |
| model | <code>string</code> |  |
| [failed] | <code>string</code> | the call gave no plan: 'refusal', 'max_tokens' or 'request' |
| [fallback] | <code>boolean</code> | asked of the fallback model |

<a name="module_generatePlan..PlanResult"></a>

### generatePlan~PlanResult : <code>Object</code>
**Kind**: inner typedef of [<code>generatePlan</code>](#module_generatePlan)  
**Properties**

| Name | Type | Description |
| --- | --- | --- |
| status | <code>string</code> | 'ok' (the plan passes every check), 'failed' (still errors after the fix rounds), 'goal-rejected' (the goal can't be planned; no model call) or 'model-error' (the model gave no plan: it declined, ran out of room, or the request failed; the rounds before it are kept) |
| plan | [<code>Plan</code>](#Plan) \| <code>null</code> | the last plan the model gave |
| errors | <code>Array.&lt;PlanError&gt;</code> | what's still wrong (none when ok) |
| rounds | <code>Array.&lt;PlanRound&gt;</code> | every call, failed ones included, the fallback's after the first model's |
| context | [<code>PlanContext</code>](#PlanContext) |  |
| [reason] | <code>string</code> | with 'model-error': 'refusal', 'max_tokens' or 'request' |
| [fellBack] | <code>Object</code> | the first model's outcome, when the fallback model was asked |

<a name="module_workoutTextModel"></a>

## workoutTextModel
The lines of a typed workout the parser couldn't read (workoutText.js), read by a model and then checked by code
(WP-11): the model proposes the sets, and every number it gives must be in the line it read, so it can't invent a
weight or a rep count. What fails a check goes to the review file instead of the database.


* [workoutTextModel](#module_workoutTextModel)
    * [.readerRequest](#module_workoutTextModel.readerRequest) ⇒ <code>Object</code>
    * [.checkReaderLines](#module_workoutTextModel.checkReaderLines) ⇒ <code>Object</code>
    * [.claudeReader](#module_workoutTextModel.claudeReader) ⇒ <code>Object</code>

<a name="module_workoutTextModel.readerRequest"></a>

### workoutTextModel.readerRequest ⇒ <code>Object</code>
The request for one workout: the whole text for context (a weighted vest mentioned at the top), and which lines
to read.

**Kind**: static constant of [<code>workoutTextModel</code>](#module_workoutTextModel)  

| Param | Type |
| --- | --- |
| text | <code>string</code> | 
| unread | <code>Array.&lt;{line: number, text: string}&gt;</code> | 

<a name="module_workoutTextModel.checkReaderLines"></a>

### workoutTextModel.checkReaderLines ⇒ <code>Object</code>
Check the model's lines against the text: each must be a line it was asked for, with at least one group, and every
weight, rep count, time and set count above 1 must be written in that line (or in a context line: a weighted vest
named at the top). Lines that pass are read; the rest are flagged with the reasons.

**Kind**: static constant of [<code>workoutTextModel</code>](#module_workoutTextModel)  

| Param | Type | Description |
| --- | --- | --- |
| lines | <code>Array.&lt;Object&gt;</code> | the model's `lines` |
| unread | <code>Array.&lt;{line: number, text: string}&gt;</code> | the lines asked for |
| [context] | <code>Array.&lt;{line: number, text: string}&gt;</code> | the log's context lines (workoutText.contextLines) |

<a name="module_workoutTextModel.claudeReader"></a>

### workoutTextModel.claudeReader ⇒ <code>Object</code>
Claude reading lines: one request per workout, structured output, no streaming (a log is short).

**Kind**: static constant of [<code>workoutTextModel</code>](#module_workoutTextModel)  

| Param | Type | Description |
| --- | --- | --- |
| [options] | <code>Object</code> |  |
| [options.client] | <code>Object</code> | an Anthropic client; injectable for tests |
| [options.model] | <code>string</code> |  |
| [options.effort] | <code>string</code> |  |

<a name="module_workoutText"></a>

## workoutText
Reading workouts typed out as text, the way Joshua wrote them in Strava descriptions (WP-11):
"MTS Row: 95lbs, 3x8", "Cable Chest Flys: 60lbs, 10; 65lbs, 2x8", "Pull-ups: 3x12", "Leg Press: 90kg, 3x12".
The parser reads only that strict shape; any other line with an exercise and numbers is left for the model
(workoutTextModel.js) and checked after, and prose is skipped.


* [workoutText](#module_workoutText)
    * _static_
        * [.parseWorkoutLine](#module_workoutText.parseWorkoutLine) ⇒ <code>Object</code> \| <code>Object</code> \| <code>Object</code>
        * [.parseWorkoutText](#module_workoutText.parseWorkoutText) ⇒ <code>Object</code>
        * [.contextLines](#module_workoutText.contextLines) ⇒ <code>Array.&lt;{line: number, text: string}&gt;</code>
        * [.nameKey](#module_workoutText.nameKey) ⇒ <code>string</code>
    * _inner_
        * [~readWork(work)](#module_workoutText..readWork) ⇒ <code>Object</code> \| <code>null</code>
        * [~readPart(part, carried)](#module_workoutText..readPart) ⇒ <code>Array.&lt;SetGroup&gt;</code> \| <code>null</code>
        * [~SetGroup](#module_workoutText..SetGroup) : <code>Object</code>

<a name="module_workoutText.parseWorkoutLine"></a>

### workoutText.parseWorkoutLine ⇒ <code>Object</code> \| <code>Object</code> \| <code>Object</code>
Read one line. Returns the exercise and its set groups; `{skip: true}` for a line that isn't an exercise (prose,
a heading, blank); `{unread: true}` for a line that looks like an exercise but isn't in the strict shape.

**Kind**: static constant of [<code>workoutText</code>](#module_workoutText)  

| Param | Type |
| --- | --- |
| line | <code>string</code> | 

<a name="module_workoutText.parseWorkoutText"></a>

### workoutText.parseWorkoutText ⇒ <code>Object</code>
Read a whole description: the exercises the parser read, the lines left for the model, in order.

**Kind**: static constant of [<code>workoutText</code>](#module_workoutText)  

| Param | Type |
| --- | --- |
| text | <code>string</code> | 

<a name="module_workoutText.contextLines"></a>

### workoutText.contextLines ⇒ <code>Array.&lt;{line: number, text: string}&gt;</code>
Lines that aren't exercises but carry a weight for the session ("With 20lbs(9kg) weighted vest") or an exercise in
another shape ("120lbs 3x10", "12 Barbell curls, 45lbs"). When a log has one, the whole log goes to the model, so
the weight isn't lost from the exercises it applies to.

**Kind**: static constant of [<code>workoutText</code>](#module_workoutText)  

| Param | Type |
| --- | --- |
| text | <code>string</code> | 

<a name="module_workoutText.nameKey"></a>

### workoutText.nameKey ⇒ <code>string</code>
A name reduced for matching: lower case, letters and digits only, a plural 's' dropped from each word.
"Pull-ups" and "pull up" both become "pull up".

**Kind**: static constant of [<code>workoutText</code>](#module_workoutText)  

| Param | Type |
| --- | --- |
| name | <code>string</code> | 

<a name="module_workoutText..readWork"></a>

### workoutText~readWork(work) ⇒ <code>Object</code> \| <code>null</code>
One piece of work: "3x8", "10", "2x 30 seconds", "0:20", "5x0:30".

**Kind**: inner method of [<code>workoutText</code>](#module_workoutText)  
**Returns**: <code>Object</code> \| <code>null</code> - {sets, reps, seconds}  

| Param | Type |
| --- | --- |
| work | <code>string</code> | 

<a name="module_workoutText..readPart"></a>

### workoutText~readPart(part, carried) ⇒ <code>Array.&lt;SetGroup&gt;</code> \| <code>null</code>
One part of a line after the colon: an optional weight, then one or more pieces of work, comma separated:
"95lbs, 3x8", "70lbs, 8, 6", "2x10, 6, 4", "0:20". A weight carries over to the parts after it until another
weight is given ("60lbs, 10; 2x8"): that is how the lines read.

**Kind**: inner method of [<code>workoutText</code>](#module_workoutText)  
**Returns**: <code>Array.&lt;SetGroup&gt;</code> \| <code>null</code> - null when the part isn't in the strict shape  

| Param | Type |
| --- | --- |
| part | <code>string</code> | 
| carried | <code>Object</code> | 

<a name="module_workoutText..SetGroup"></a>

### workoutText~SetGroup : <code>Object</code>
**Kind**: inner typedef of [<code>workoutText</code>](#module_workoutText)  
**Properties**

| Name | Type | Description |
| --- | --- | --- |
| sets | <code>number</code> |  |
| reps | <code>number</code> \| <code>null</code> | null for a hold |
| seconds | <code>number</code> \| <code>null</code> | a hold's time |
| weight | <code>number</code> \| <code>null</code> | as typed |
| unit | <code>string</code> \| <code>null</code> | 'lbs' or 'kg' when there is a weight |

<a name="module_uuidPrimaryKeys"></a>

## uuidPrimaryKeys
WP-60: one kind of primary key, a UUID, for every record. The first rows were written by hand with numbers (the 14
muscles, 3 exercises and 6 workouts the app started with) and later reference rows with readable names (equipment
'barbell', muscle 'chest_upper', category 'upper'), while every row added since got a generated UUID.

Reference data (muscles, equipment, categories) keeps its readable name as `key`: code, imports and the planner use
the key, never the id or the display name, so names can be translated (APP-9).

Every record with an id to change, and every record that links to one, is read whole, dropped and created again
with the new ids: json-fs-query's `alter` can't make a field `auto` or add a unique key, and deleting a row whose
text id is stored as a number leaves it in the primary key's index (json-fs-query 3.7.0), so rows can't be replaced
one at a time. Plans and planned workouts keep their records; only their links are updated.

Not all or nothing across records: run it on a database that's in git (database/ is), so a failure can be undone
with `git checkout database/`.


* [uuidPrimaryKeys](#module_uuidPrimaryKeys)
    * _static_
        * [.startingMuscleKeys](#module_uuidPrimaryKeys.startingMuscleKeys)
        * [.uuidPrimaryKeys](#module_uuidPrimaryKeys.uuidPrimaryKeys) ⇒ <code>Promise.&lt;Object.&lt;string, number&gt;&gt;</code>
    * _inner_
        * [~SCHEMAS](#module_uuidPrimaryKeys..SCHEMAS)
        * [~BATCH](#module_uuidPrimaryKeys..BATCH)
        * [~isUuid(value)](#module_uuidPrimaryKeys..isUuid) ⇒ <code>boolean</code>
        * [~assignments(row, quote)](#module_uuidPrimaryKeys..assignments) ⇒ <code>string</code>
        * [~insertAll(query, quote, record, rows)](#module_uuidPrimaryKeys..insertAll)
        * [~newIds(rows)](#module_uuidPrimaryKeys..newIds) ⇒ <code>Map.&lt;string, string&gt;</code>
        * [~mapped(ids, old, what)](#module_uuidPrimaryKeys..mapped) ⇒ <code>string</code>

<a name="module_uuidPrimaryKeys.startingMuscleKeys"></a>

### uuidPrimaryKeys.startingMuscleKeys
Keys for the 14 muscles the app started with (number ids), short like the region keys that point at them
(chest_upper, delt_front, traps_upper). Fixed here, as they were on 2026-12-17.

**Kind**: static constant of [<code>uuidPrimaryKeys</code>](#module_uuidPrimaryKeys)  
<a name="module_uuidPrimaryKeys.uuidPrimaryKeys"></a>

### uuidPrimaryKeys.uuidPrimaryKeys ⇒ <code>Promise.&lt;Object.&lt;string, number&gt;&gt;</code>
The migration: every row of every record ends with a UUID `_id`, and every link with the new ids.

**Kind**: static constant of [<code>uuidPrimaryKeys</code>](#module_uuidPrimaryKeys)  
**Returns**: <code>Promise.&lt;Object.&lt;string, number&gt;&gt;</code> - how many ids changed in each record  

| Param | Type | Description |
| --- | --- | --- |
| query | <code>function</code> | json-fs-query's query, configured for the database |
| quote | <code>function</code> | json-fs-query's quote |

<a name="module_uuidPrimaryKeys..SCHEMAS"></a>

### uuidPrimaryKeys~SCHEMAS
The records rebuilt, in the order they're created (a record before the ones that link to it), as they were on
2026-12-17 apart from the new `key` and `auto` ids.

**Kind**: inner constant of [<code>uuidPrimaryKeys</code>](#module_uuidPrimaryKeys)  
<a name="module_uuidPrimaryKeys..BATCH"></a>

### uuidPrimaryKeys~BATCH
Rows per insert statement, to keep each statement a reasonable size.

**Kind**: inner constant of [<code>uuidPrimaryKeys</code>](#module_uuidPrimaryKeys)  
<a name="module_uuidPrimaryKeys..isUuid"></a>

### uuidPrimaryKeys~isUuid(value) ⇒ <code>boolean</code>
Whether a value is a UUID.

**Kind**: inner method of [<code>uuidPrimaryKeys</code>](#module_uuidPrimaryKeys)  

| Param | Type |
| --- | --- |
| value | <code>\*</code> | 

<a name="module_uuidPrimaryKeys..assignments"></a>

### uuidPrimaryKeys~assignments(row, quote) ⇒ <code>string</code>
A row's values as query assignments, leaving out missing ones.

**Kind**: inner method of [<code>uuidPrimaryKeys</code>](#module_uuidPrimaryKeys)  

| Param | Type |
| --- | --- |
| row | <code>Object</code> | 
| quote | <code>function</code> | 

<a name="module_uuidPrimaryKeys..insertAll"></a>

### uuidPrimaryKeys~insertAll(query, quote, record, rows)
Insert rows, a batch per statement.

**Kind**: inner method of [<code>uuidPrimaryKeys</code>](#module_uuidPrimaryKeys)  

| Param | Type |
| --- | --- |
| query | <code>function</code> | 
| quote | <code>function</code> | 
| record | <code>string</code> | 
| rows | <code>Array.&lt;Object&gt;</code> | 

<a name="module_uuidPrimaryKeys..newIds"></a>

### uuidPrimaryKeys~newIds(rows) ⇒ <code>Map.&lt;string, string&gt;</code>
New ids for a record's rows: a UUID stays, anything else gets a new one. Keyed by the old id as text, since the
links stored number ids as text ('11') and some rows as numbers.

**Kind**: inner method of [<code>uuidPrimaryKeys</code>](#module_uuidPrimaryKeys)  

| Param | Type |
| --- | --- |
| rows | <code>Array.&lt;Object&gt;</code> | 

<a name="module_uuidPrimaryKeys..mapped"></a>

### uuidPrimaryKeys~mapped(ids, old, what) ⇒ <code>string</code>
The new id for an old one, failing on an id the record doesn't have (a link to a missing row).

**Kind**: inner method of [<code>uuidPrimaryKeys</code>](#module_uuidPrimaryKeys)  

| Param | Type | Description |
| --- | --- | --- |
| ids | <code>Map.&lt;string, string&gt;</code> |  |
| old | <code>\*</code> |  |
| what | <code>string</code> | for the error |

<a name="module_units"></a>

## units
Weights in kg or lbs, and timed holds. A workout stores its weight as entered, in the unit the equipment shows
(`weight` as decimal text, since json-fs-query has no decimal type, and `unit`), and every weight is shown in the
viewer's preferred unit, with the entered value kept alongside. Holds are whole `seconds`. WP-8, 2026-11-26: most
gym equipment here is in lbs, while Joshua thinks in kg.


* [units](#module_units)
    * [.KG_PER_LB](#module_units.KG_PER_LB)
    * [.WEIGHT_UNITS](#module_units.WEIGHT_UNITS)
    * [.convertWeight](#module_units.convertWeight) ⇒ <code>number</code>
    * [.formatAmount](#module_units.formatAmount) ⇒ <code>string</code>
    * [.workoutWeight](#module_units.workoutWeight) ⇒ <code>Object</code> \| <code>null</code>
    * [.readWeightText](#module_units.readWeightText) ⇒ <code>Object</code>
    * [.showWeight](#module_units.showWeight) ⇒ <code>Object</code> \| <code>null</code>
    * [.formatSeconds](#module_units.formatSeconds) ⇒ <code>string</code>
    * [.defaultUnit](#module_units.defaultUnit) ⇒ <code>string</code>

<a name="module_units.KG_PER_LB"></a>

### units.KG\_PER\_LB
One pound in kilograms (exact, by definition).

**Kind**: static constant of [<code>units</code>](#module_units)  
<a name="module_units.WEIGHT_UNITS"></a>

### units.WEIGHT\_UNITS
The units a weight can be in.

**Kind**: static constant of [<code>units</code>](#module_units)  
<a name="module_units.convertWeight"></a>

### units.convertWeight ⇒ <code>number</code>
A weight in another unit, unrounded.

**Kind**: static constant of [<code>units</code>](#module_units)  

| Param | Type | Description |
| --- | --- | --- |
| amount | <code>number</code> |  |
| from | <code>string</code> | 'kg' or 'lbs' |
| to | <code>string</code> | 'kg' or 'lbs' |

<a name="module_units.formatAmount"></a>

### units.formatAmount ⇒ <code>string</code>
A number for people: at most one decimal, none when it's whole (67.5, 30.6, 225).

**Kind**: static constant of [<code>units</code>](#module_units)  

| Param | Type |
| --- | --- |
| amount | <code>number</code> | 

<a name="module_units.workoutWeight"></a>

### units.workoutWeight ⇒ <code>Object</code> \| <code>null</code>
A workout's weight, or null when it has none: `weight` and `unit`, or the old `weight_effort` text ('180lbs',
'2x40lbs', which is 80 lbs), so rows from before the change still read.

**Kind**: static constant of [<code>units</code>](#module_units)  

| Param | Type |
| --- | --- |
| workout | <code>Object</code> | 

<a name="module_units.readWeightText"></a>

### units.readWeightText ⇒ <code>Object</code>
The old `weight_effort` text read as a weight or a hold: '180lbs', '2x40lbs' (two 40s: 80 lbs), '0:30', '2:00',
'30 seconds'. Anything else reads as neither.

**Kind**: static constant of [<code>units</code>](#module_units)  

| Param | Type |
| --- | --- |
| text | <code>string</code> | 

<a name="module_units.showWeight"></a>

### units.showWeight ⇒ <code>Object</code> \| <code>null</code>
A weight shown in the viewer's unit: '81.6 kg'. When that isn't the unit it was entered in, `entered` is the
original ('180 lbs'), to show alongside.

**Kind**: static constant of [<code>units</code>](#module_units)  

| Param | Type | Description |
| --- | --- | --- |
| weight | <code>Object</code> \| <code>null</code> |  |
| preferredUnit | <code>string</code> | 'kg' or 'lbs' |

<a name="module_units.formatSeconds"></a>

### units.formatSeconds ⇒ <code>string</code>
Seconds as a clock: 30 is '0:30', 125 is '2:05'.

**Kind**: static constant of [<code>units</code>](#module_units)  

| Param | Type |
| --- | --- |
| seconds | <code>number</code> | 

<a name="module_units.defaultUnit"></a>

### units.defaultUnit ⇒ <code>string</code>
A starting unit for someone who hasn't chosen one: lbs where it's the everyday unit (the US, Liberia, Myanmar),
kg everywhere else.

**Kind**: static constant of [<code>units</code>](#module_units)  

| Param | Type | Description |
| --- | --- | --- |
| [locale] | <code>string</code> | e.g. 'en-US' |

<a name="module_sheetImport"></a>

## sheetImport
Importing Joshua's workout history from his Google Sheets ("Workout Progress - Upper Body / Lower Body / Core",
exported as CSV). Each sheet is a grid: the first row is session dates (newest first), each later row an exercise,
and each cell what was done that day, as `;`-separated groups of `weight, reps`:

  300lbs, 10            one set of 10 at 300 lbs
  60lbs, 2x5            2 sets of 5
  50lbs, 6,10           a set of 6, then a set of 10
  3x8                   bodyweight: 3 sets of 8
  02:00:00 / 2x 30 seconds / 5x0:30   timed holds (Sheets turns 2:00 into 02:00:00)

Anything else is read as far as it can be, and the cell's own text is kept in the workout's note so nothing is lost.
This module only parses; scripts/import-sheets.js writes to the database.


* [sheetImport](#module_sheetImport)
    * _static_
        * [.parseCsv](#module_sheetImport.parseCsv) ⇒ <code>Array.&lt;Array.&lt;string&gt;&gt;</code>
        * [.cleanName](#module_sheetImport.cleanName) ⇒ <code>string</code>
        * [.nameKey](#module_sheetImport.nameKey) ⇒ <code>string</code>
        * [.readDuration](#module_sheetImport.readDuration) ⇒ <code>string</code> \| <code>null</code>
        * [.readReps](#module_sheetImport.readReps) ⇒ <code>Array.&lt;{sets: number, reps: number}&gt;</code> \| <code>null</code>
        * [.readGroup](#module_sheetImport.readGroup) ⇒ <code>Object</code>
        * [.readCell](#module_sheetImport.readCell) ⇒ <code>Object</code>
        * [.parseSheet](#module_sheetImport.parseSheet) ⇒ <code>Object</code>
        * [.guessEquipment](#module_sheetImport.guessEquipment) ⇒ <code>Array.&lt;string&gt;</code>
    * _inner_
        * [~spellingFixes](#module_sheetImport..spellingFixes)
        * [~equipmentRules](#module_sheetImport..equipmentRules)

<a name="module_sheetImport.parseCsv"></a>

### sheetImport.parseCsv ⇒ <code>Array.&lt;Array.&lt;string&gt;&gt;</code>
Parse CSV text (RFC 4180: quoted fields, "" for a quote, commas and line breaks inside quotes, CRLF, a BOM).

**Kind**: static constant of [<code>sheetImport</code>](#module_sheetImport)  

| Param | Type |
| --- | --- |
| text | <code>string</code> | 

<a name="module_sheetImport.cleanName"></a>

### sheetImport.cleanName ⇒ <code>string</code>
An exercise name as stored: trimmed, single-spaced, known typos fixed.

**Kind**: static constant of [<code>sheetImport</code>](#module_sheetImport)  

| Param | Type |
| --- | --- |
| name | <code>string</code> | 

<a name="module_sheetImport.nameKey"></a>

### sheetImport.nameKey ⇒ <code>string</code>
The key two names are matched by: case and spacing don't matter ("Seated leg curl" is "Seated Leg Curl").

**Kind**: static constant of [<code>sheetImport</code>](#module_sheetImport)  

| Param | Type |
| --- | --- |
| name | <code>string</code> | 

<a name="module_sheetImport.readDuration"></a>

### sheetImport.readDuration ⇒ <code>string</code> \| <code>null</code>
A timed effort as written in the sheet, or null when the text isn't a time: `02:00:00` (Sheets' reading of 2:00)
becomes `2:00`, `00:20` becomes `0:20`, `30 seconds` stays.

**Kind**: static constant of [<code>sheetImport</code>](#module_sheetImport)  

| Param | Type |
| --- | --- |
| text | <code>string</code> | 

<a name="module_sheetImport.readReps"></a>

### sheetImport.readReps ⇒ <code>Array.&lt;{sets: number, reps: number}&gt;</code> \| <code>null</code>
Read a list of reps like `10`, `2x5`, `6,10`, `2x6, 4` into set groups.

**Kind**: static constant of [<code>sheetImport</code>](#module_sheetImport)  
**Returns**: <code>Array.&lt;{sets: number, reps: number}&gt;</code> \| <code>null</code> - null when any part isn't a rep count.  

| Param | Type |
| --- | --- |
| text | <code>string</code> | 

<a name="module_sheetImport.readGroup"></a>

### sheetImport.readGroup ⇒ <code>Object</code>
One `;`-separated group of a cell: a weight (optional) and its reps, or a timed hold.

**Kind**: static constant of [<code>sheetImport</code>](#module_sheetImport)  
**Returns**: <code>Object</code> - exact is false when part of the text couldn't be read (the cell's text then goes in the note).  

| Param | Type |
| --- | --- |
| text | <code>string</code> | 

<a name="module_sheetImport.readCell"></a>

### sheetImport.readCell ⇒ <code>Object</code>
A whole cell: its groups, in order.

**Kind**: static constant of [<code>sheetImport</code>](#module_sheetImport)  

| Param | Type |
| --- | --- |
| text | <code>string</code> | 

<a name="module_sheetImport.parseSheet"></a>

### sheetImport.parseSheet ⇒ <code>Object</code>
A sheet's CSV as workouts.

**Kind**: static constant of [<code>sheetImport</code>](#module_sheetImport)  

| Param | Type | Default | Description |
| --- | --- | --- | --- |
| text | <code>string</code> |  |  |
| area | <code>string</code> |  | The sheet's body area, e.g. 'upper'. |
| [fixes] | <code>Array.&lt;{area: string, exercise: string, text: string, date: (string\|undefined), moveTo: (string\|undefined), moveArea: (string\|undefined)}&gt;</code> | <code>[]</code> | Single cells corrected by hand, found by sheet, exercise and cell text: `date` dates a cell in a column with no date; `moveTo` logs the cell under another exercise (in `moveArea`, default this sheet's). |

<a name="module_sheetImport.guessEquipment"></a>

### sheetImport.guessEquipment ⇒ <code>Array.&lt;string&gt;</code>
Equipment an exercise probably uses, from its name. A guess for Joshua to review; an empty list means bodyweight
or unknown.

**Kind**: static constant of [<code>sheetImport</code>](#module_sheetImport)  

| Param | Type |
| --- | --- |
| name | <code>string</code> | 

<a name="module_sheetImport..spellingFixes"></a>

### sheetImport~spellingFixes
Known misspellings in the sheets, fixed on import (the original text goes in the report).

**Kind**: inner constant of [<code>sheetImport</code>](#module_sheetImport)  
<a name="module_sheetImport..equipmentRules"></a>

### sheetImport~equipmentRules
Equipment guessed from an exercise's name, checked in order; a name can match several.

**Kind**: inner constant of [<code>sheetImport</code>](#module_sheetImport)  
<a name="module_muscleMap"></a>

## muscleMap
The muscle map: every muscle (some split into regions that training can target separately) and how much of each
exercise's work each muscle does. Worked out with Joshua on 2026-11-26 (WP-1; the discussion and the reasons are in
tm's WP/muscle-map).

Rules:
- An exercise links to a region where its muscle has them (Chest: upper, mid/lower), otherwise to the muscle.
- A rank is the muscle's share of the work, 0-100: 100 the target, 60-80 strong, 30-50 minor. Estimates, to be
  fine-tuned.
- No stabilizers, except the core on lifts that need heavy bracing (squats including hack and Smith, deadlifts,
  RDLs, standing presses): abs, obliques and erector spinae get about 20.
- An exercise is mapped for its usual form (cable cross: high to low).


* [muscleMap](#module_muscleMap)
    * _static_
        * [.muscles](#module_muscleMap.muscles) : <code>Array.&lt;{key: string, name: string, alias: string, parent: (string\|undefined)}&gt;</code>
        * [.exerciseShares](#module_muscleMap.exerciseShares) : <code>Object.&lt;string, Object.&lt;string, number&gt;&gt;</code>
        * [.equipment](#module_muscleMap.equipment)
        * [.exerciseEquipment](#module_muscleMap.exerciseEquipment)
        * [.exerciseDescriptions](#module_muscleMap.exerciseDescriptions)
        * [.applyMuscleMap](#module_muscleMap.applyMuscleMap) ⇒ <code>Promise.&lt;{musclesAdded: Array.&lt;string&gt;, musclesUpdated: Array.&lt;string&gt;, exercisesLinked: number, links: number, unmapped: Array.&lt;string&gt;, missing: Array.&lt;string&gt;}&gt;</code>
    * _inner_
        * [~U](#module_muscleMap..U)
        * [~CORE](#module_muscleMap..CORE)
        * [~pressTriceps(share)](#module_muscleMap..pressTriceps) ⇒ <code>Object.&lt;string, number&gt;</code>

<a name="module_muscleMap.muscles"></a>

### muscleMap.muscles : <code>Array.&lt;{key: string, name: string, alias: string, parent: (string\|undefined)}&gt;</code>
Every muscle, by key (WP-60: the database gives each a UUID `_id`; code names muscles by key). The first 14 are the
ones the app started with; a muscle with regions is a parent, and its regions name its key in `parent`, which is
stored as the parent's id in `parent_id`. Parents come before their regions.

**Kind**: static constant of [<code>muscleMap</code>](#module_muscleMap)  
<a name="module_muscleMap.exerciseShares"></a>

### muscleMap.exerciseShares : <code>Object.&lt;string, Object.&lt;string, number&gt;&gt;</code>
Each exercise's muscles, by exercise name (matched without case or spacing) to muscle or region key and share.

**Kind**: static constant of [<code>muscleMap</code>](#module_muscleMap)  
<a name="module_muscleMap.equipment"></a>

### muscleMap.equipment
Equipment added with WP-30 (the history used gear the sheet never did).

**Kind**: static constant of [<code>muscleMap</code>](#module_muscleMap)  
<a name="module_muscleMap.exerciseEquipment"></a>

### muscleMap.exerciseEquipment
The equipment each exercise needs (by key), for exercises mapped after the sheet import (which set the rest). Only adds
links: an exercise's existing equipment stays. Bodyweight exercises need none.

**Kind**: static constant of [<code>muscleMap</code>](#module_muscleMap)  
<a name="module_muscleMap.exerciseDescriptions"></a>

### muscleMap.exerciseDescriptions
Descriptions written for users, by exercise name.

**Kind**: static constant of [<code>muscleMap</code>](#module_muscleMap)  
<a name="module_muscleMap.applyMuscleMap"></a>

### muscleMap.applyMuscleMap ⇒ <code>Promise.&lt;{musclesAdded: Array.&lt;string&gt;, musclesUpdated: Array.&lt;string&gt;, exercisesLinked: number, links: number, unmapped: Array.&lt;string&gt;, missing: Array.&lt;string&gt;}&gt;</code>
Write the muscle map into a database: the muscles (adding `parent_id` to the record if it's missing), each mapped
exercise's links (replacing the ones it had), and the descriptions. Running it again changes nothing.

**Kind**: static constant of [<code>muscleMap</code>](#module_muscleMap)  
**Returns**: <code>Promise.&lt;{musclesAdded: Array.&lt;string&gt;, musclesUpdated: Array.&lt;string&gt;, exercisesLinked: number, links: number, unmapped: Array.&lt;string&gt;, missing: Array.&lt;string&gt;}&gt;</code> - unmapped: stored exercises with no entry in the map; missing: map entries with no stored exercise.  

| Param | Type | Description |
| --- | --- | --- |
| query | <code>function</code> | json-fs-query's query, configured for the database. |
| quote | <code>function</code> | json-fs-query's quote. |

<a name="module_muscleMap..U"></a>

### muscleMap~U
Short names for the muscle keys used in the shares below.

**Kind**: inner constant of [<code>muscleMap</code>](#module_muscleMap)  
<a name="module_muscleMap..CORE"></a>

### muscleMap~CORE
The core share on lifts that need heavy bracing (erector spinae keeps a bigger share where it has one).

**Kind**: inner constant of [<code>muscleMap</code>](#module_muscleMap)  
<a name="module_muscleMap..pressTriceps"></a>

### muscleMap~pressTriceps(share) ⇒ <code>Object.&lt;string, number&gt;</code>
Triceps in a press, push-up or dip: the share goes to the lateral and medial heads, and the long head gets about 60%
of it (to the nearest 10).

**Kind**: inner method of [<code>muscleMap</code>](#module_muscleMap)  

| Param | Type |
| --- | --- |
| share | <code>number</code> | 

<a name="module_migrations"></a>

## migrations
Changes to the database's records, in order. Each one checks whether it has already run, so `migrate()` can be run
any time: on database/ by scripts/migrate.js, and on every test database (testDatabase.js), so tests always see
the current schema even before database/ has been migrated.


* [migrations](#module_migrations)
    * _static_
        * [.migrations](#module_migrations.migrations) : <code>Array.&lt;{name: string, applied: function(function()): Promise.&lt;boolean&gt;, up: function(function(), function()): Promise.&lt;Object&gt;}&gt;</code>
        * [.migrate](#module_migrations.migrate) ⇒ <code>Promise.&lt;Array.&lt;{name: string, result: Object}&gt;&gt;</code>
    * _inner_
        * [~fieldsOf(query, record)](#module_migrations..fieldsOf) ⇒ <code>Promise.&lt;Array.&lt;string&gt;&gt;</code>

<a name="module_migrations.migrations"></a>

### migrations.migrations : <code>Array.&lt;{name: string, applied: function(function()): Promise.&lt;boolean&gt;, up: function(function(), function()): Promise.&lt;Object&gt;}&gt;</code>
**Kind**: static constant of [<code>migrations</code>](#module_migrations)  
<a name="module_migrations.migrate"></a>

### migrations.migrate ⇒ <code>Promise.&lt;Array.&lt;{name: string, result: Object}&gt;&gt;</code>
Run every migration that hasn't run yet, in order.

**Kind**: static constant of [<code>migrations</code>](#module_migrations)  
**Returns**: <code>Promise.&lt;Array.&lt;{name: string, result: Object}&gt;&gt;</code> - the migrations that ran, with what each reported  

| Param | Type | Description |
| --- | --- | --- |
| query | <code>function</code> | json-fs-query's query, configured for the database |
| quote | <code>function</code> | json-fs-query's quote |

<a name="module_migrations..fieldsOf"></a>

### migrations~fieldsOf(query, record) ⇒ <code>Promise.&lt;Array.&lt;string&gt;&gt;</code>
The fields of a record.

**Kind**: inner method of [<code>migrations</code>](#module_migrations)  

| Param | Type |
| --- | --- |
| query | <code>function</code> | 
| record | <code>string</code> | 

<a name="module_instagramCaptions"></a>

## instagramCaptions
Workouts typed into Instagram captions (WP-11), as rows the history review reads like Strava's. Captions come
from an Instagram data download (posts.json's "Caption" labels, plus reels), gathered into
[{date, timestamp, text}]. A trip post written later starts with the day it is about ("March 12"): that day is
the workout's. Only captions that type out weights or sets are kept, and runs, weigh-ins and meals are left out.


* [instagramCaptions](#module_instagramCaptions)
    * [.captionDay](#module_instagramCaptions.captionDay) ⇒ <code>string</code>
    * [.captionRows](#module_instagramCaptions.captionRows) ⇒ <code>Array.&lt;Object&gt;</code>

<a name="module_instagramCaptions.captionDay"></a>

### instagramCaptions.captionDay ⇒ <code>string</code>
The day a caption is about: a first line like "March 12" names it (in the year it was posted, or the year
before when that month is later than the post); one about yesterday or last night means the day before;
otherwise the day it was posted.

**Kind**: static constant of [<code>instagramCaptions</code>](#module_instagramCaptions)  
**Returns**: <code>string</code> - 'YYYY-MM-DD'  

| Param | Type |
| --- | --- |
| caption | <code>Object</code> | 

<a name="module_instagramCaptions.captionRows"></a>

### instagramCaptions.captionRows ⇒ <code>Array.&lt;Object&gt;</code>
Captions as activity rows in the shape history-review reads from Strava's CSV.

**Kind**: static constant of [<code>instagramCaptions</code>](#module_instagramCaptions)  
**Returns**: <code>Array.&lt;Object&gt;</code> - {'Activity Type', 'Activity ID', 'Activity Name', 'Activity Description', date}  

| Param | Type |
| --- | --- |
| captions | <code>Array.&lt;{date: string, timestamp: number, text: string}&gt;</code> | 

<a name="module_historyImport"></a>

## historyImport
Importing past workouts from a reviewed file (scripts/history-review.js, WP-11): one workouts row per set group,
marked with its source. Exercises the review matched to a new name are created first (name and description only:
their muscles are mapped later). A date that already has workouts is left alone, so the import never doubles a
day and can be run again.


* [historyImport](#module_historyImport)
    * [.historyRows](#module_historyImport.historyRows) ⇒ <code>Object</code>
    * [.importHistory](#module_historyImport.importHistory) ⇒ <code>Promise.&lt;{created: Array.&lt;string&gt;, inserted: number, skippedDates: Array.&lt;string&gt;, unmapped: Array.&lt;Object&gt;}&gt;</code>

<a name="module_historyImport.historyRows"></a>

### historyImport.historyRows ⇒ <code>Object</code>
The workouts rows a review stands for, without touching the database.

**Kind**: static constant of [<code>historyImport</code>](#module_historyImport)  

| Param | Type | Description |
| --- | --- | --- |
| review | <code>Object</code> | history-review's JSON: {sessions: [{date, lines: [{name, groups, exerciseId, exercise, isNew, skip}]}]} |
| idsByName | <code>Map.&lt;string, string&gt;</code> | exercise name -> id, the new exercises included |
| [options] | <code>Object</code> |  |
| [options.existingDates] | <code>Set.&lt;string&gt;</code> | dates that already have workouts: skipped |
| [options.source] | <code>string</code> |  |

<a name="module_historyImport.importHistory"></a>

### historyImport.importHistory ⇒ <code>Promise.&lt;{created: Array.&lt;string&gt;, inserted: number, skippedDates: Array.&lt;string&gt;, unmapped: Array.&lt;Object&gt;}&gt;</code>
Create the new exercises the review uses, then insert its rows.

**Kind**: static constant of [<code>historyImport</code>](#module_historyImport)  

| Param | Type | Description |
| --- | --- | --- |
| query | <code>function</code> |  |
| quote | <code>function</code> |  |
| review | <code>Object</code> |  |
| newExercises | <code>Array.&lt;{name: string, description: string}&gt;</code> |  |
| [options] | <code>Object</code> | source |

<a name="module_garminWeights"></a>

## garminWeights
Bodyweight from a Garmin Connect export (WP-9, WP-11): the userBioMetrics file
(DI_CONNECT/DI-Connect-Wellness/<id>_userBioMetrics.json) has every weigh-in, in grams. Only the weight and its
day are kept; the file's other health values stay out. One entry a day (the day's last weigh-in), in kg to 0.1,
which is how Garmin takes it. 2026-12-06.

<a name="module_garminWeights.readGarminWeights"></a>

### garminWeights.readGarminWeights ⇒ <code>Array.&lt;{date: string, weight: string, unit: string, source: string}&gt;</code>
The weigh-ins in a userBioMetrics export, one a day, oldest first.

**Kind**: static constant of [<code>garminWeights</code>](#module_garminWeights)  
**Returns**: <code>Array.&lt;{date: string, weight: string, unit: string, source: string}&gt;</code> - body_weights rows  

| Param | Type | Description |
| --- | --- | --- |
| entries | <code>Array.&lt;Object&gt;</code> | the file's JSON |

<a name="module_garminSummaries"></a>

## garminSummaries
Strength sessions from a Garmin Connect export's summaries (WP-11), for days with no typed log anywhere else.
Each summary exercise has only totals: sets, reps, and volume (grams lifted). So a session becomes set groups
with the reps split the way Joshua trained then ("Body by Mark": 12 first, falling toward 6-8, even numbers) and
the average weight per rep on every set. Garmin's names are its own guesses: an explicit map turns them into
exercises, and fixes per day correct weights typed in the wrong unit.


* [garminSummaries](#module_garminSummaries)
    * [.splitReps](#module_garminSummaries.splitReps) ⇒ <code>Array.&lt;number&gt;</code>
    * [.garminName](#module_garminSummaries.garminName) ⇒ <code>string</code>
    * [.garminGroups](#module_garminSummaries.garminGroups) ⇒ <code>Array.&lt;Object&gt;</code>
    * [.garminSessions](#module_garminSummaries.garminSessions) ⇒ <code>Object</code>

<a name="module_garminSummaries.splitReps"></a>

### garminSummaries.splitReps ⇒ <code>Array.&lt;number&gt;</code>
A rep total split over sets: as even as it divides, the larger sets first, odd pairs moved to even numbers
(11, 11, 10 -> 12, 10, 10).

**Kind**: static constant of [<code>garminSummaries</code>](#module_garminSummaries)  

| Param | Type |
| --- | --- |
| reps | <code>number</code> | 
| sets | <code>number</code> | 

<a name="module_garminSummaries.garminName"></a>

### garminSummaries.garminName ⇒ <code>string</code>
Garmin's name for a summary exercise: its sub-category when it has one.

**Kind**: static constant of [<code>garminSummaries</code>](#module_garminSummaries)  
**Returns**: <code>string</code> - lower case, like 'incline_smith_machine_bench_press'  

| Param | Type |
| --- | --- |
| exercise | <code>Object</code> | 

<a name="module_garminSummaries.garminGroups"></a>

### garminSummaries.garminGroups ⇒ <code>Array.&lt;Object&gt;</code>
One summary exercise as review set groups: one group a set, with the average weight in lbs (rounded to 0.5).

**Kind**: static constant of [<code>garminSummaries</code>](#module_garminSummaries)  

| Param | Type | Description |
| --- | --- | --- |
| exercise | <code>Object</code> | {sets, reps, volume} |
| [factor] | <code>number</code> | 1, or 1 / 2.2046 when lbs were typed as kg |

<a name="module_garminSummaries.garminSessions"></a>

### garminSummaries.garminSessions ⇒ <code>Object</code>
Garmin summaries as review sessions, in history-review's shape.

**Kind**: static constant of [<code>garminSummaries</code>](#module_garminSummaries)  

| Param | Type | Description |
| --- | --- | --- |
| activities | <code>Array.&lt;Object&gt;</code> | summarizedActivitiesExport entries |
| options | <code>Object</code> |  |
| options.day | <code>function</code> | startTimeGmt -> local 'YYYY-MM-DD' |
| options.before | <code>string</code> | only days before this |
| options.skipDates | <code>Set.&lt;string&gt;</code> | days that already have workouts (or another source) |
| options.names | <code>Object.&lt;string, string&gt;</code> | Garmin name -> exercise name, or 'skip' |
| [options.fixes] | <code>Object.&lt;string, Object.&lt;string, (number\|Object)&gt;&gt;</code> | date -> Garmin name -> a weight factor, or   {factor, exercise, note} when that day's exercise was another one |
| options.match | <code>function</code> | exercise name -> {exerciseId, exercise, isNew} |

<a name="module_csv"></a>

## csv
A small CSV reader for exports (Strava's activities.csv): quoted fields may hold commas, quotes ("") and newlines.


* [csv](#module_csv)
    * [.parseCsv](#module_csv.parseCsv) ⇒ <code>Array.&lt;Array.&lt;string&gt;&gt;</code>
    * [.parseCsvRecords](#module_csv.parseCsvRecords) ⇒ <code>Array.&lt;Object.&lt;string, string&gt;&gt;</code>

<a name="module_csv.parseCsv"></a>

### csv.parseCsv ⇒ <code>Array.&lt;Array.&lt;string&gt;&gt;</code>
Read CSV text into rows of fields.

**Kind**: static constant of [<code>csv</code>](#module_csv)  

| Param | Type |
| --- | --- |
| text | <code>string</code> | 

<a name="module_csv.parseCsvRecords"></a>

### csv.parseCsvRecords ⇒ <code>Array.&lt;Object.&lt;string, string&gt;&gt;</code>
Read CSV text with a header row into objects keyed by the header's names.

**Kind**: static constant of [<code>csv</code>](#module_csv)  

| Param | Type |
| --- | --- |
| text | <code>string</code> | 

<a name="PLAN_STYLES"></a>

## PLAN\_STYLES
How a person can say they train, in the app's fixed words: each has the sentence the model reads. A profile names
the words, so nobody's own text reaches the model (WP-35, design D6). WP-21 adds more styles here.

**Kind**: global constant  
<a name="styleText"></a>

## styleText ⇒ <code>string</code>
A profile's style words as the sentences the model reads. A word that isn't one of PLAN_STYLES is refused instead of
sent, and so is free text.

**Kind**: global constant  
**Returns**: <code>string</code> - '' when there are none  

| Param | Type |
| --- | --- |
| [words] | <code>Array.&lt;string&gt;</code> | 

<a name="planRequest"></a>

## planRequest ⇒ <code>Object</code>
What a plan request says about a person: the allowed fields of the context, and nothing else (WP-35, design D6 in
tm doc WP/security-design). The checks keep using the whole context, on the person's side.

Left out on purpose: every date (a last session is so many weeks ago, weeks are numbers), the names a person typed
(hideNames), their height, the no-gos (those exercises just aren't in the list), and whether they are cutting or
bulking (a week only says how fast weights may rise).

**Kind**: global constant  
**Returns**: <code>Object</code> - JSON-ready; a field with no value is left out when it's turned into text  

| Param | Type |
| --- | --- |
| context | [<code>PlanContext</code>](#PlanContext) | 

<a name="hideNames"></a>

## hideNames ⇒ [<code>PlanContext</code>](#PlanContext)
A plan context without the names a person typed: an exercise they made is 'custom exercise 1' (its muscles say what
it is), and a machine goes by its equipment. Exercises from the shared catalog keep their names. The checks' errors
name exercises and machines, so the errors a model reads come from this context too. WP-35, design D6.

**Kind**: global constant  
**Returns**: [<code>PlanContext</code>](#PlanContext) - a copy; the one given stays as it is  

| Param | Type |
| --- | --- |
| context | [<code>PlanContext</code>](#PlanContext) | 

<a name="logWorkout"></a>

## logWorkout
Log a new workout entry. The weight is stored as entered, in the unit the equipment shows.

**Kind**: global constant  

| Param | Description |
| --- | --- |
| exerciseId |  |
| weight | the amount, e.g. 67.5 (optional: bodyweight and holds have none) |
| unit | 'kg' or 'lbs' |
| seconds | a timed hold's length (optional) |
| sets |  |
| reps |  |
| note |  |
| date | defaults to today (the local date, see localDate), in the same 'YYYY-MM-DD' shape the rest of the data uses |
| order | where this entry falls among others logged the same day (defaults to first) |

<a name="updateWorkout"></a>

## updateWorkout
Update an existing workout entry - e.g. correcting the plan with what was actually done.

**Kind**: global constant  

| Param | Description |
| --- | --- |
| workoutId |  |
| changes | any subset of weight (with unit)/seconds/sets/reps/note to change; an empty weight clears it |

<a name="addExercise"></a>

## addExercise
Add a new exercise, with the muscles it works (primary/secondary, by whatever rank you give). It's marked `custom`:
its name is the person's own text, so a plan request leaves it out (see planRequest).

**Kind**: global constant  

| Param | Type | Description |
| --- | --- | --- |
| name |  |  |
| description |  |  |
| muscleAssignments | <code>Array.&lt;{muscleId: number, rank: number}&gt;</code> | one row per muscle this exercise works |

<a name="exercise"></a>

## exercise ⇒ <code>function</code>
A value that is the _id of the exercise with this name, once it's inserted: exercises' ids are generated on insert
(json-fs-query's `auto` replaces any _id given), so rows refer to them through this.

**Kind**: global constant  

| Param | Type |
| --- | --- |
| name | <code>string</code> | 

<a name="muscle"></a>

## muscle ⇒ <code>function</code>
A value that is the _id of the muscle with this key, once it's inserted (ids are generated, WP-60).

**Kind**: global constant  

| Param | Type | Description |
| --- | --- | --- |
| key | <code>string</code> | e.g. 'chest' |

<a name="seedRows"></a>

## seedRows
The rows every test database starts with: the app's original seed data (14 muscles, by key, 3 exercises each linked to one
muscle, and 6 workouts on 2024-06-02 and 2024-06-05). Fixed here, so tests never depend on the real database/,
which changes with every workout logged.

**Kind**: global constant  
<a name="createTestDatabase"></a>

## createTestDatabase ⇒ <code>Promise.&lt;Object.&lt;string, Array.&lt;Object&gt;&gt;&gt;</code>
Build a test database at destination: every record the real database has, with the same fields and keys (read
from its record files, so a schema change reaches the tests, then migrated), holding only the given rows. Configures
json-fs-query to use it.

**Kind**: global constant  
**Returns**: <code>Promise.&lt;Object.&lt;string, Array.&lt;Object&gt;&gt;&gt;</code> - The inserted rows by record (with their generated ids).  

| Param | Type | Default | Description |
| --- | --- | --- | --- |
| destination | <code>string</code> |  | The folder to create the test database in. |
| [rows] | <code>Object.&lt;string, Array.&lt;Object&gt;&gt;</code> | <code>seedRows</code> | The rows to insert, by record, in an order that keeps the foreign keys valid. |
| [source] | <code>string</code> | <code>&quot;&#x27;database/&#x27;&quot;</code> | The real database whose schema is copied. |

<a name="createReads"></a>

## createReads ⇒ <code>Object</code>
The app's reads, given the json-fs-query `query` and `quote` to run them with: Node's (workoutQueries.js, for the
API server and the tests) or the browser build's (browserReads.js, for the page, which reads database/ from its own
origin over fetch()). Reads need no server; only writes do.

**Kind**: global constant  

| Param | Type |
| --- | --- |
| jsonFsQuery | <code>Object</code> | 


* [createReads](#createReads) ⇒ <code>Object</code>
    * [~quoteId(id)](#createReads..quoteId) ⇒ <code>string</code> \| <code>undefined</code> \| <code>null</code>
    * [~getMusclePriority(today)](#createReads..getMusclePriority)
    * [~getExercisesForMuscle(muscleId)](#createReads..getExercisesForMuscle)
    * [~getLastSession(exerciseId)](#createReads..getLastSession)
    * [~getPlannedDays(from, [days])](#createReads..getPlannedDays) ⇒ <code>Promise.&lt;Array.&lt;{date: string, week: number, kind: string, exercises: Array.&lt;Object&gt;}&gt;&gt;</code>

<a name="createReads..quoteId"></a>

### createReads~quoteId(id) ⇒ <code>string</code> \| <code>undefined</code> \| <code>null</code>
An id as a query value: quoted, since ids are strings and a generated one (a UUID such as
'aca3a0b4-5539-...') reads as subtraction when it isn't. A missing id stays missing, so the query still fails on it.

**Kind**: inner method of [<code>createReads</code>](#createReads)  

| Param |
| --- |
| id | 

<a name="createReads..getMusclePriority"></a>

### createReads~getMusclePriority(today)
Rank every muscle by how much it needs attention right now, from a real read of the database.

**Kind**: inner method of [<code>createReads</code>](#createReads)  

| Param | Description |
| --- | --- |
| today | injectable for testing; defaults to the real current time |

<a name="createReads..getExercisesForMuscle"></a>

### createReads~getExercisesForMuscle(muscleId)
Every exercise linked to a given muscle, via exercise_muscle, the biggest share of the work first.

**Kind**: inner method of [<code>createReads</code>](#createReads)  

| Param |
| --- |
| muscleId | 

<a name="createReads..getLastSession"></a>

### createReads~getLastSession(exerciseId)
The most recently logged workout for a given exercise, or null if it's never been logged.

**Kind**: inner method of [<code>createReads</code>](#createReads)  

| Param |
| --- |
| exerciseId | 

<a name="createReads..getPlannedDays"></a>

### createReads~getPlannedDays(from, [days]) ⇒ <code>Promise.&lt;Array.&lt;{date: string, week: number, kind: string, exercises: Array.&lt;Object&gt;}&gt;&gt;</code>
The next days of the active plan, from a date on: each day's planned exercises in order, with their names.
Empty when there is no saved plan.

**Kind**: inner method of [<code>createReads</code>](#createReads)  

| Param | Type | Default | Description |
| --- | --- | --- | --- |
| from | <code>string</code> |  | 'YYYY-MM-DD', usually today |
| [days] | <code>number</code> | <code>2</code> | how many planned days to return |

<a name="musclePriority"></a>

## musclePriority
Rank muscles by how much they need attention right now, from a real read of the database: every muscle (including
ones never worked at all), and every workout row with the muscles its exercise works.

Work is counted in weighted sets: a workout row's sets times the muscle's share of the exercise (rank / 100), so 3
sets of bench press give the mid and lower chest 3 and the front deltoid 1.5. A muscle counts as worked on a day
with at least WORKED_DAY_SETS weighted sets. It needs priority when it has recovered (RECOVERY_DAYS since it was
last worked, or never worked) and is still short of the weekly target in the last 7 days. Muscles needing priority
sort first, the biggest shortfall first, then the longest since worked.

A muscle split into regions (Pectorals: upper chest, mid and lower chest) is ranked by its regions, since exercises
link to those: the muscle itself isn't listed, and each region's name starts with the muscle's (`group` is the
muscle's name, for grouping).

**Kind**: global constant  

| Param | Type | Description |
| --- | --- | --- |
| muscles |  | every row from `read muscles` |
| workoutsWithMuscles |  | workout rows, each with `sets` (a row without it counts as 1 set) and a `.muscles` array: each muscle's `_id` and `rank` (0-100; a muscle without a rank counts as 100) |
| today |  | injectable for testing; defaults to the real current time (only its local date counts). Workouts dated after it are ignored |
| [options] | <code>Object</code> | weeklyTarget: weighted sets per muscle per week (default 10) |

<a name="localDate"></a>

## localDate
A date as 'YYYY-MM-DD' in the machine's own timezone - the shape every workout's date uses. Not
toISOString().slice(0, 10): that's the UTC date, which is already tomorrow in the evening anywhere
west of UTC (21:30 in Toronto is 01:30 UTC).

**Kind**: global constant  

| Param | Description |
| --- | --- |
| date | defaults to now |

<a name="toBase64Url"></a>

## toBase64Url ⇒ <code>string</code>
Bytes as base64url text with no padding (RFC 4648 section 5), safe in JSON and URLs.

**Kind**: global constant  

| Param | Type |
| --- | --- |
| bytes | <code>Uint8Array</code> | 

<a name="fromBase64Url"></a>

## fromBase64Url ⇒ <code>Uint8Array</code>
Base64url text (padding optional) back to bytes. Throws on anything that isn't base64url.

**Kind**: global constant  

| Param | Type |
| --- | --- |
| text | <code>string</code> | 

<a name="toBytes"></a>

## toBytes ⇒ <code>Uint8Array</code>
A string as UTF-8 bytes; bytes are returned as they are.

**Kind**: global constant  

| Param | Type |
| --- | --- |
| value | <code>string</code> \| <code>Uint8Array</code> | 

<a name="fromUtf8"></a>

## fromUtf8 ⇒ <code>string</code>
UTF-8 bytes as a string.

**Kind**: global constant  

| Param | Type |
| --- | --- |
| bytes | <code>Uint8Array</code> | 

<a name="toCrockford"></a>

## toCrockford ⇒ <code>string</code>
Bytes as Crockford base32 in dash-separated groups of four: "7ZQ4-K0D2-...". 32 bytes make 52 characters.

**Kind**: global constant  

| Param | Type |
| --- | --- |
| bytes | <code>Uint8Array</code> | 

<a name="fromCrockford"></a>

## fromCrockford ⇒ <code>Uint8Array</code>
Crockford base32 back to bytes, forgiving the way people copy codes: any case, spaces and dashes, O for 0, I and L
for 1. Throws on other characters, on the wrong length, or when the unused last bits aren't zero (a typo).

**Kind**: global constant  

| Param | Type | Description |
| --- | --- | --- |
| text | <code>string</code> |  |
| length | <code>number</code> | how many bytes the text must hold |

<a name="WRAP_KINDS"></a>

## WRAP\_KINDS : <code>Array.&lt;string&gt;</code>
The ways a data key can be wrapped (design D1, D2). 'passphrase' joins with Argon2id and a field for its salt.

**Kind**: global constant  
<a name="generateDataKey"></a>

## generateDataKey ⇒ <code>Promise.&lt;CryptoKey&gt;</code>
A new random data key: AES-256-GCM, extractable so sign-up can wrap it (passkey, recovery key). After sign-up, use
the non-extractable key unwrapDataKey gives.

**Kind**: global constant  
<a name="deriveWrappingKey"></a>

## deriveWrappingKey ⇒ <code>Promise.&lt;CryptoKey&gt;</code>
The AES key that wraps a data key, from a secret (PRF output or recovery key) through HKDF-SHA-256.
The kind is in HKDF's info, so the same secret gives a different key for each kind.

**Kind**: global constant  

| Param | Type | Description |
| --- | --- | --- |
| secret | <code>Uint8Array</code> | 32 bytes or more |
| kind | <code>string</code> | one of WRAP_KINDS |

<a name="wrapDataKey"></a>

## wrapDataKey ⇒ <code>Promise.&lt;{v: number, kind: string, iv: string, key: string}&gt;</code>
The data key wrapped by a secret, for the server to store: `{ v, kind, iv, key }`. The user id is bound in as
additional data, so a wrap only unlocks for the account it was made for.

**Kind**: global constant  

| Param | Type | Description |
| --- | --- | --- |
| dataKey | <code>CryptoKey</code> |  |
| secret | <code>Uint8Array</code> | 32 bytes or more |
| options | <code>Object</code> |  |

<a name="unwrapDataKey"></a>

## unwrapDataKey ⇒ <code>Promise.&lt;CryptoKey&gt;</code>
The data key back from a wrap and its secret. Throws "This secret doesn't unlock the data key" for a wrong secret,
another user's wrap, or a changed wrap. The key can't be exported (so a script in the page can use it but not take
it away) unless `extractable` is true, which only adding a passkey needs (wrapDataKey exports it to wrap it).

**Kind**: global constant  

| Param | Type |
| --- | --- |
| wrap | <code>Object</code> | 
| secret | <code>Uint8Array</code> | 
| options | <code>Object</code> | 

<a name="formatRecoveryKey"></a>

## formatRecoveryKey ⇒ <code>Promise.&lt;string&gt;</code>
A recovery key's text from its 32-byte secret: the secret and a 2-byte check (the start of its SHA-256) as 55
Crockford base32 characters in groups of four.

**Kind**: global constant  

| Param | Type | Description |
| --- | --- | --- |
| secret | <code>Uint8Array</code> | 32 bytes |

<a name="generateRecoveryKey"></a>

## generateRecoveryKey ⇒ <code>Promise.&lt;string&gt;</code>
A new recovery key, as text to show once at sign-up (256 random bits plus the check).

**Kind**: global constant  
<a name="recoveryKeySecret"></a>

## recoveryKeySecret ⇒ <code>Promise.&lt;Uint8Array&gt;</code>
A recovery key as typed or pasted, back to the secret for wrapDataKey/unwrapDataKey (kind 'recovery'). Forgives
case, spaces, dashes, O for 0 and I/L for 1. Throws on a wrong length or character, and "This recovery key has a
typo" when the check doesn't match, before any unwrap is tried.

**Kind**: global constant  

| Param | Type |
| --- | --- |
| text | <code>string</code> | 

<a name="encrypt"></a>

## encrypt ⇒ <code>Promise.&lt;{v: number, iv: string, data: string}&gt;</code>
Bytes or a string encrypted with the data key: `{ v, iv, data }`. The context (what and where this record is) is
bound in as additional data and must be given again to decrypt.

**Kind**: global constant  

| Param | Type | Description |
| --- | --- | --- |
| dataKey | <code>CryptoKey</code> |  |
| plaintext | <code>Uint8Array</code> \| <code>string</code> |  |
| context | <code>string</code> | for example "entry device-1 42" |

<a name="decrypt"></a>

## decrypt ⇒ <code>Promise.&lt;Uint8Array&gt;</code>
A box from encrypt() back to bytes. Throws "This record can't be decrypted" for the wrong key or context, or a
changed box.

**Kind**: global constant  

| Param | Type |
| --- | --- |
| dataKey | <code>CryptoKey</code> | 
| box | <code>Object</code> | 
| context | <code>string</code> | 

<a name="generateInboxKeyPair"></a>

## generateInboxKeyPair ⇒ <code>Promise.&lt;CryptoKeyPair&gt;</code>
A new inbox key pair (X25519). The public key goes to the server (exportInboxPublicKey); the private key is stored
wrapped by the data key (wrapInboxPrivateKey).

**Kind**: global constant  
<a name="exportInboxPublicKey"></a>

## exportInboxPublicKey ⇒ <code>Promise.&lt;string&gt;</code>
The inbox public key as base64url text (32 raw bytes), for the server.

**Kind**: global constant  

| Param | Type |
| --- | --- |
| publicKey | <code>CryptoKey</code> | 

<a name="wrapInboxPrivateKey"></a>

## wrapInboxPrivateKey ⇒ <code>Promise.&lt;{v: number, iv: string, key: string}&gt;</code>
The inbox private key wrapped by the data key, for the server to store: `{ v, iv, key }`.

**Kind**: global constant  

| Param | Type |
| --- | --- |
| privateKey | <code>CryptoKey</code> | 
| dataKey | <code>CryptoKey</code> | 
| options | <code>Object</code> | 

<a name="unwrapInboxPrivateKey"></a>

## unwrapInboxPrivateKey ⇒ <code>Promise.&lt;CryptoKey&gt;</code>
The inbox private key back from its wrap (not extractable: it only opens inbox boxes).

**Kind**: global constant  

| Param | Type |
| --- | --- |
| wrap | <code>Object</code> | 
| dataKey | <code>CryptoKey</code> | 
| options | <code>Object</code> | 

<a name="seal"></a>

## seal ⇒ <code>Promise.&lt;{v: number, epk: string, iv: string, data: string}&gt;</code>
Seal bytes or a string to a user's inbox public key: `{ v, epk, iv, data }`. Anyone with the public key can seal
(the server, as data arrives); only the private key opens it. A one-time key pair per box, so boxes don't link.

**Kind**: global constant  

| Param | Type | Description |
| --- | --- | --- |
| publicKey | <code>string</code> | from exportInboxPublicKey |
| plaintext | <code>Uint8Array</code> \| <code>string</code> |  |
| context | <code>string</code> | for example "garmin 2026-12-10", bound in as additional data |

<a name="open"></a>

## open ⇒ <code>Promise.&lt;Uint8Array&gt;</code>
Open an inbox box with the user's inbox keys. Throws "This inbox box can't be opened" for another user's key, the
wrong context, or a changed box (its one-time key included).

**Kind**: global constant  

| Param | Type | Description |
| --- | --- | --- |
| inbox | <code>Object</code> | the private key from unwrapInboxPrivateKey, and the   public key as exportInboxPublicKey gave it (the device keeps it beside the wrapped private key) |
| box | <code>Object</code> |  |
| context | <code>string</code> |  |

<a name="workout"></a>

## workout ⇒ <code>DomItem</code>
Generates a table for a workout plan.

**Kind**: global constant  
<a name="formatPlannedDay"></a>

## formatPlannedDay ⇒ <code>string</code>
A planned day's heading: "Monday 2026-12-14, week 2 (lighter)".

**Kind**: global constant  

| Param | Type |
| --- | --- |
| day | <code>Object</code> | 

<a name="formatPlannedExercise"></a>

## formatPlannedExercise ⇒ <code>string</code>
One planned exercise in a line, its weight in the viewer's unit and, when the equipment's unit differs, as planned
in brackets: "Bench Press: 3x5 at 65.8 kg (145 lbs)". With no weight: "Pull-ups: 2x8".

**Kind**: global constant  

| Param | Type | Default | Description |
| --- | --- | --- | --- |
| exercise | <code>Object</code> |  | a planned_workouts row with its exercise's name |
| [preferredUnit] | <code>string</code> | <code>&quot;&#x27;kg&#x27;&quot;</code> | 'kg' or 'lbs' |

<a name="plannedDays"></a>

## plannedDays ⇒ <code>DomItem</code>
The next planned days of the saved plan, each a heading and its exercises in order.

**Kind**: global constant  

| Param | Type | Default | Description |
| --- | --- | --- | --- |
| days | <code>Array.&lt;{date: string, week: number, kind: string, exercises: Array.&lt;Object&gt;}&gt;</code> |  | getPlannedDays()'s shape |
| [preferredUnit] | <code>string</code> | <code>&quot;&#x27;kg&#x27;&quot;</code> | 'kg' or 'lbs' |

<a name="musclePriorityList"></a>

## musclePriorityList ⇒ <code>Object.&lt;DomItem&gt;</code>
Generates a table ranking muscles by how much they need attention right now.

**Kind**: global constant  

| Param | Type | Description |
| --- | --- | --- |
| priorityRows | <code>Array</code> | musclePriority()'s shape: [{ muscleId, name, daysSinceLastWorked, weeklySets, weeklyTarget, needsPriority }] |

<a name="logWorkoutForm"></a>

## logWorkoutForm ⇒ <code>Object</code>
Builds the log-workout form's DOM structure. No event wiring here - see exercisePicker.js's
own note on why that has to happen after this is attached into the real document and rendered.
The weight is entered in the unit the equipment shows (the unit picker starts on the exercise's last unit).

**Kind**: global constant  
<a name="readFormValues"></a>

## readFormValues
Reads the form's current field values, independent of which button triggered it. A hold's time ('0:45', '45s')
becomes seconds.

**Kind**: global constant  

| Param | Type |
| --- | --- |
| form | <code>Object</code> | 

<a name="wireLogWorkoutFormEvents"></a>

## wireLogWorkoutFormEvents
Wires the form's submit and update buttons - see logWorkoutForm's own note on timing.

**Kind**: global constant  

| Param | Type | Description |
| --- | --- | --- |
| form | <code>Object</code> |  |
| onSubmit | <code>function</code> | ({ weight, unit, seconds, sets, reps, note, date }) => void, logs a brand new entry |
| onUpdate | <code>function</code> | ({ weight, unit, seconds, sets, reps, note, date }) => void, corrects the most recently shown entry |

<a name="formatLastSession"></a>

## formatLastSession ⇒ <code>string</code>
A session in one line, its weight in the viewer's unit and, when the equipment's unit differs, the weight as
entered in brackets: "Last time: 81.6 kg (180 lbs), 3x10 on 2024-06-05". A hold shows its time instead.

**Kind**: global constant  

| Param | Type | Default | Description |
| --- | --- | --- | --- |
| session | <code>Object</code> \| <code>null</code> |  | getLastSession()'s shape, or null if never logged |
| [preferredUnit] | <code>string</code> | <code>&quot;&#x27;kg&#x27;&quot;</code> | 'kg' or 'lbs' |

<a name="lastSessionDisplay"></a>

## lastSessionDisplay ⇒ <code>DomItem</code>
**Kind**: global constant  

| Param | Type | Default | Description |
| --- | --- | --- | --- |
| session | <code>Object</code> \| <code>null</code> |  | getLastSession()'s shape, or null if never logged |
| [preferredUnit] | <code>string</code> | <code>&quot;&#x27;kg&#x27;&quot;</code> | 'kg' or 'lbs' |

<a name="exercisePicker"></a>

## exercisePicker ⇒ <code>Object</code>
Builds the muscle -> exercise picker's DOM structure. No event wiring here - fullAddEventListener
needs a complete parentItem chain up to the real document root (it throws otherwise), which a
freshly-built, not-yet-attached DomItem doesn't have yet. Call wireExercisePickerEvents once this
is attached into the real document and rendered.

**Kind**: global constant  

| Param | Type | Description |
| --- | --- | --- |
| priorityRows | <code>Array</code> | musclePriority()'s shape, ordered by priority - becomes the muscle dropdown's options, top priority first |

<a name="wireExercisePickerEvents"></a>

## wireExercisePickerEvents
Wires the picker's change events, once it's attached into the real document and rendered -
see exercisePicker's own note on why this can't happen at construction time.

**Kind**: global constant  

| Param | Type | Description |
| --- | --- | --- |
| picker | <code>Object</code> |  |
| onMuscleChange | <code>function</code> | (muscleId: string) => void |
| onExerciseChange | <code>function</code> | (exerciseId: string) => void |

<a name="detail"></a>

## detail ⇒ <code>DomItem</code>
Generates a menu with the provided index as the currently selected item.

**Kind**: global constant  

| Param | Type |
| --- | --- |
| currentIndex | <code>number</code> | 

<a name="addExerciseForm"></a>

## addExerciseForm ⇒ <code>Object</code>
Builds the add-exercise form's DOM structure. No event wiring here - see exercisePicker.js's
own note on why that has to happen after this is attached into the real document and rendered.
Primary and secondary are two separate multi-selects (rather than one picker with a per-muscle
rank) - a real exercise's muscles split cleanly into those two buckets, and a plain multi-select
needs no dynamic add/remove row UI to support picking several of each.

**Kind**: global constant  

| Param | Type | Description |
| --- | --- | --- |
| muscles | <code>Array</code> | musclePriority()'s shape (every real muscle, not just priority ones) - becomes both selects' options |

<a name="wireAddExerciseFormEvents"></a>

## wireAddExerciseFormEvents
Wires the form's submit button - see addExerciseForm's own note on timing.

**Kind**: global constant  

| Param | Type | Description |
| --- | --- | --- |
| form | <code>Object</code> |  |
| onSubmit | <code>function</code> | ({ name, description, primaryMuscleIds, secondaryMuscleIds }) => void |

<a name="responsiveTable"></a>

## responsiveTable ⇒ <code>Object.&lt;DomItem&gt;</code>
Generates a menu with the provided index as the currently selected item.

**Kind**: global constant  

| Param | Type |
| --- | --- |
| tableRows | <code>Array</code> | 
| tableHeadings | <code>Array</code> | 
| tableClass | <code>string</code> | 

<a name="weightAssignments"></a>

## weightAssignments(weight, unit, [clear]) ⇒ <code>Array.&lt;string&gt;</code>
A weight as query assignments: the amount as decimal text (json-fs-query has no decimal type) and its unit. An
empty or missing amount assigns nothing, unless `clear` is set (an update clearing the weight).

**Kind**: global function  

| Param | Type | Default |
| --- | --- | --- |
| weight | <code>number</code> \| <code>string</code> \| <code>undefined</code> |  | 
| unit | <code>string</code> |  | 
| [clear] | <code>boolean</code> | <code>false</code> | 

<a name="dayNumber"></a>

## dayNumber(date)
A 'YYYY-MM-DD' date as a whole day number, so two dates are compared as calendar days, never as moments: a
workout's date has no time of day, and new Date('YYYY-MM-DD') is midnight UTC, which in the evening west of UTC
is already more than a day before the local "now" (21:30 in Toronto counted yesterday's workout as 2 days ago).

**Kind**: global function  

| Param |
| --- |
| date | 

<a name="PlanExercise"></a>

## PlanExercise : <code>Object</code>
**Kind**: global typedef  
**Properties**

| Name | Type |
| --- | --- |
| exerciseId | <code>string</code> | 
| equipmentId | <code>string</code> \| <code>null</code> | 
| sets | <code>number</code> | 
| reps | <code>number</code> | 
| weight | <code>Object</code> \| <code>null</code> | 

<a name="Plan"></a>

## Plan : <code>Object</code>
**Kind**: global typedef  
**Properties**

| Name | Type |
| --- | --- |
| summary | <code>string</code> | 
| weeks | <code>Array.&lt;{week: number, days: Array.&lt;{dayOfWeek: number, exercises: Array.&lt;PlanExercise&gt;}&gt;}&gt;</code> | 

<a name="Goal"></a>

## Goal : <code>Object</code>
**Kind**: global typedef  
**Properties**

| Name | Type | Description |
| --- | --- | --- |
| exerciseId | <code>string</code> | v1: one strength goal on one exercise |
| weight | <code>Object</code> | the weight to lift |
| reps | <code>number</code> | for this many reps |
| weeks | <code>number</code> | 4 to 12 |
| [startDate] | <code>string</code> | 'YYYY-MM-DD'; the plan starts that week's Monday (the Monday on or after it). Without it, the Monday after today. |

<a name="ContextExercise"></a>

## ContextExercise : <code>Object</code>
**Kind**: global typedef  
**Properties**

| Name | Type | Description |
| --- | --- | --- |
| id | <code>string</code> |  |
| name | <code>string</code> |  |
| [custom] | <code>boolean</code> | the person made this exercise, so its name is theirs (never sent to a model) |
| equipment | <code>Array.&lt;string&gt;</code> | the keys of the equipment it needs, all in the gym |
| loadedEquipment | <code>string</code> \| <code>null</code> | the one that takes the weight, or null |
| load | <code>Equipment</code> \| <code>null</code> | the weights it can be set to: its own machine's (gymProfile machines) or its equipment's; null for a bodyweight exercise. `load.assisted`: the weight is a counterweight (less is harder) |
| muscles | <code>Array.&lt;{muscleId: string, groupId: string, name: string, share: number}&gt;</code> | share of the work, 0-100; muscleId is the muscle's key, groupId its group's key (its parent, or itself) |
| last | <code>Object</code> \| <code>null</code> |  |
| estimatedMax | <code>Object</code> \| <code>null</code> | in the profile's unit; null on an assisted machine. On a bodyweight exercise in profile.repMaxes or profile.addedWeight: of bodyweight plus any added weight (null without a bodyweight) |
| [addedEquipment] | <code>string</code> | what takes added weight on a bodyweight exercise (dip_belt; profile.addedWeight) |
| [addedLoad] | <code>Equipment</code> | the weights it can add; the exercise is done with one or without (weight null) |
| [startingPoint] | <code>Object</code> \| <code>null</code> | on an assisted exercise with an unassisted version (profile.assistedVersions): the counterweight for about that many hard reps |

<a name="PlanContext"></a>

## PlanContext : <code>Object</code>
**Kind**: global typedef  
**Properties**

| Name | Type | Description |
| --- | --- | --- |
| today | <code>string</code> | 'YYYY-MM-DD' |
| goal | <code>Object</code> | the goal with its exercise's name, its estimated max now and the max the target implies |
| profile | <code>GymProfile</code> |  |
| bodyweight | <code>Object</code> \| <code>null</code> | the latest on or before today, in the profile's unit |
| schedule | <code>Array.&lt;ScheduleWeek&gt;</code> | each week's start, phase and kind (build, lighter, taper, test) |
| exercises | [<code>Array.&lt;ContextExercise&gt;</code>](#ContextExercise) |  |
| musclePriority | <code>Array.&lt;Object&gt;</code> |  |

