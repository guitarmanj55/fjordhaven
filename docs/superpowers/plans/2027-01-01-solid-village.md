# Solid Village Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every store real contents and per-good switches, show all seven goods, explain happiness, and turn goals into chapters, without changing the balance.

**Architecture:** Three new pure simulation modules own goods (`stores.js`), mood reasons (`mood.js`) and chapters (`goals.js`). `w.stock` stays as the village total that the rest of the game reads, but only `stores.js` writes it. Panels are functions that turn a world into HTML (`src/ui/panels.js`), so Node can test them; `main.js` wires up taps.

**Tech Stack:** Plain ES modules, vendored Three.js r170, `node --test`, the shared e2e-kit. No new dependencies.

**Spec:** `docs/superpowers/specs/2027-01-01-solid-village-design.md`. Read it first; its copy, numbers and rules apply as written.

## Global Constraints

- `src/sim/` stays pure: no DOM, timers or `Math.random`. Plans stay plain data.
- With no switches touched, seeded scripted runs match today's population and goods day by day.
- Free Settlement has no chapters, goals or win screen.
- No store limits, wishes, callings, floods, trade or new buildings.
- Touch targets at least 44px. Design for 402 x 874, then check landscape.
- Storage keys keep the `fjordhaven_` prefix. New files go in `SHELL` in `sw.js`.
- Files may be CRLF. Use Edit/Write for code, not sed.
- Commit locally on `main` after each task. Push only in Task 9, because pushing deploys.

## Review Focus

1. **Tapping a switch as the panel refreshes:** the tap must register. iPhones don't focus buttons on tap, so today's focus check doesn't protect it. (Task 7)
2. **Every switch off in every storehouse:** goods still reach the hall, and everyone still eats. (Task 3)
3. **Pulling down a store while someone is walking to it with a load:** nothing is lost. (Task 3)
4. **Opening an old save while villagers are mid-delivery:** it carries on, with nothing lost. (Task 6)
5. **Four-figure stocks:** the bar stays inside 402px. (Task 7)

## Files

| File | Responsibility |
|---|---|
| `src/sim/stores.js` (new) | What each store holds and accepts; the only writer of goods |
| `src/sim/mood.js` (new) | Reasons behind mood, per villager and village |
| `src/sim/goals.js` (new) | Goal progress, chapters, winning |
| `src/ui/panels.js` (new) | HTML for the goods bar and the store, mood and goals panels |
| `src/sim/data.js` | Chapters, mood numbers, good groups |
| `src/sim/{buildings,villagers,world,save}.js` | Use the new modules |
| `src/main.js`, `index.html`, `style.css` | Wiring and layout |
| `src/render/{models,view}.js` | Piles outside stores |
| `test/{stores,mood,goals,save,panels}.test.js`, `test/fixtures/` | Tests and captured baselines |

---

### Task 1: Mockups for Oli to pick from

No game code until this is settled.

- [ ] **Step 1:** Load `frontend-design`, then show an inline widget, 402px wide, with two options for each of: goods bar with the date card and buttons, Storehouse panel, happiness panel, goals panel. Use the spec's example numbers and the game's existing colours from `style.css`. Include one frame with every good at 999.
- [ ] **Step 2:** Ask Oli to pick. Record the picks as a short "Chosen look" section at the end of the spec, and commit the spec.

### Task 2: Tidy-up commit and baselines

**Files:** Create `scripts/baseline.mjs`, `test/fixtures/baseline.json`, `test/fixtures/save-v1.json`, `test/baseline.test.js`

**Interfaces:** Produces `runDays(scenario, seed, days) -> [{day, pop, stock}]`, exported from `scripts/baseline.mjs`; importing it must not write files.

- [ ] **Step 1:** Run `npm test`, `npm run check` and `npm run lint`. Commit the lint tidy-up that is already in the folder on its own (the nine modified files plus `biome.json`).
- [ ] **Step 2:** Write `runDays`, stepping the world and calling `botTick` every 30 steps as `scripts/probe.js` does. Stop at `days` or when the village is lost.
- [ ] **Step 3:** Before touching `src/sim/`, capture `baseline.json`: `first` with its default seed, 11 and 42, and `longdark` with its default seed, 60 days each.
- [ ] **Step 4:** Capture `save-v1.json` with today's `serialize`: `first`, default seed, scripted, from day 12 onwards at the first moment some villager has `carry` set and a storehouse is built. If the bot builds no storehouse, place one in the script.
- [ ] **Step 5:** Add the test `untouched switches leave the game as it was`: for each captured run, `assert.deepEqual(runDays(...), captured)`. Run `npm test`; expect PASS. Commit.

### Task 3: Stores with real contents and switches

**Files:** Create `src/sim/stores.js`, `test/stores.test.js`. Modify `data.js`, `buildings.js`, `villagers.js`, `world.js`.

**Interfaces:** Produces:
```js
// data.js
FOOD_GOODS = ['fish', 'berries', 'bread']; MATERIAL_GOODS = ['logs', 'planks', 'stone'];
// stores.js. Stores have b.goods {good: n} and b.accepts {good: boolean}
initStore(b)                          // zero goods, accepts everything
storesOf(w)                           // built stores, in building order
nearestStore(w, x, z, goods = null)   // accepts at least one of goods; null = any store; measured to the door
addGoods(w, k, n, x, z, exceptId = 0) // to the nearest accepting store; returns it
takeGoods(w, k, n, x, z)              // boolean; changes nothing if the village has too few
emptyInto(w, from, to)
setAccepts(b, goods, on)              // does nothing on the hall
acceptOnly(b, goods)                  // shortcut buttons
```

- [ ] **Step 1:** Write failing tests in `stores.test.js`. Helper `sumsMatch(w)` asserts that, for each of `RES`, `w.stock[k]` equals the sum of `b.goods[k]` over `storesOf(w)`, and that none is negative.
  - `a new village keeps its goods in the hall`: hall goods equal `w.stock`, and `sumsMatch`.
  - `goods go to the nearest store that accepts them`: a storehouse beside (x, z) gets the logs; after `setAccepts(store, ['logs'], false)` the hall gets them.
  - `refused goods are used first`: storehouse holds 5 logs and refuses logs, hall holds 20; taking 7 beside the hall leaves 0 and 18.
  - `taking too much changes nothing`: returns `false`, and amounts are unchanged.
  - `the hall cannot refuse`: `setAccepts(hall, RES, false)` leaves every switch on.
  - `a switch changed mid-walk sends the load elsewhere`: a villager on a deposit plan to the storehouse, which then refuses that good; run one day; the load is in another store and `sumsMatch`.
  - `pulling down a full store moves its goods to the hall`, including with a villager on the way to it carrying a load: village total plus carried goods rises only by the refund.
  - `every storehouse refusing everything still feeds the village`: scripted `first` run, two storehouses with all switches off, 5 days; nobody has left, both storehouses are empty, `sumsMatch`.
  - `totals hold through a busy year`: scripted for 20 days; every day flip one seeded-random switch, and on day 10 pull down a storehouse; `sumsMatch` daily.
- [ ] **Step 2:** Run `node --test test/stores.test.js`; expect FAIL (module missing).
- [ ] **Step 3:** Implement `stores.js`. Taking order: refusing stores first, then nearest door to (x, z), ties by building order. `stores.js` must not import `buildings.js`.
- [ ] **Step 4:** Route every goods change through it:
  - `finish()` calls `initStore` for storage buildings without goods.
  - `createWorld` starts `w.stock` at zero and adds the scenario's goods once the hall stands.
  - `place()` takes costs at the site, and adds cleared logs after the building is pushed and finished.
  - `demolish()` empties a store into the hall, then adds the refund with `exceptId` set to that store.
  - `villagers.js`: delete its own `nearestStore`. Deposit trips pass the carried good, meals `FOOD_GOODS`, and crafting its ingredient.
  - `DO.deposit`: the plan's store may have changed, so find the accepting store whose door is the villager's tile. If there is none, return `false`, which keeps the load and replans.
  - `DO.eat` and `DO.take` take from the villager's position; winter heating from the home; `dropPlan` adds at the villager's position.
- [ ] **Step 5:** Run `npm test`; expect PASS, including the Task 2 baseline. Confirm with a search that no file but `stores.js` assigns to `w.stock[...]`. Commit.

### Task 4: Reasons behind happiness

**Files:** Create `src/sim/mood.js`, `test/mood.test.js`. Modify `data.js`, `villagers.js` (`villagerSecond`).

**Interfaces:** Produces:
```js
moodParts(w, v, c)  // [{id, label, value}], unrounded
moodTarget(parts)   // sum clamped to 0..100
villageMood(w)      // {now, target, trend: 'rising'|'falling'|'steady', parts: [{id, label, value, note}]}
```
Ids and labels, in order: `base` Everyone starts at, `home` Homes, `food` Well fed, `meals` Varied meals, `warmth` Warmth, `work` Work, `pole` Midsummer Pole.

- [ ] **Step 1:** Move today's numbers from `villagerSecond` into `MOOD` in `data.js`, unchanged.
- [ ] **Step 2:** Write failing tests:
  - `a settled villager's reasons add up`: home, hunger 80, three kinds of meal, a job, near a pole, in summer: 50+12+8+12+4+12 = 98.
  - `a homeless, starving, freezing villager bottoms out at 0`.
  - `mood moves towards the sum of its reasons`: for every villager in a scripted 8-day run, one `villagerSecond` call changes `joy` by `(moodTarget(moodParts(...)) - joy) * 0.05`.
  - `warmth shows only when it matters`: absent in summer when everyone is warm, present in winter.
  - `the lines shown add up to the target shown`: village values are whole numbers that sum to `target` when nobody is clamped.
  - `an empty village does not break`: `villageMood` returns zeros and `steady`.
- [ ] **Step 3:** Implement, and make `villagerSecond` use `moodTarget(moodParts(...))`. Village lines average villagers who aren't leaving, rounded by largest remainder so they add up. `steady` means within 2 points. Notes:

| Line | Note, when it applies |
|---|---|
| home | `2 have no bed` |
| food | `3 are hungry` |
| meals | `1 more kind of food would help` / `2 more kinds of food would help` |
| warmth | `4 are cold` |
| work | `3 have no job` |
| pole | `nobody lives near one` / `5 live too far from one` |

  Use "1 has" and "1 is" for one person, and "1 lives" for the pole. For meals, count the missing kinds as 3 minus the average number of kinds, rounded, and show no note at 0.
- [ ] **Step 4:** Run `npm test`; expect PASS, including the baseline. Commit.

### Task 5: Goal chapters

**Files:** Create `src/sim/goals.js`, `test/goals.test.js`. Modify `data.js`, `world.js`, `scripts/probe.js`.

**Interfaces:** Produces:
```js
// data.js: SCENARIOS.x.chapters = [{name, goals: [{id, type, n?, k?, kinds?, text}]}], winAfter: 4. Free: chapters []
// world: w.done = {goalId: true}, w.chapter = chapters finished. w.goals is removed.
goalProgress(w, g)               // {have, need}
checkGoals(w, {quiet = false})   // quiet: update state, emit nothing
```
Events: `{e:'goal', id}`, `{e:'chapter', name, last}`, `{e:'won'}`.

- [ ] **Step 1:** Put the spec's chapter table in `data.js`. Types: `pop`, `survive`, `built` (any of `kinds` ever built), `count` (buildings of `k` standing), `stock` (good `k`), `food`, `happy` (at least 8 villagers), `variety` (kinds of food in store), `road` (tiles with `wear` above 0.7). Id format: type, then `k` or `kinds`, then `n`, such as `pop-10`, `survive-1`, `built-bakehouse`.
- [ ] **Step 2:** Write failing tests:
  - `chapters open in order`: finishing Landfall moves `w.chapter` to 1 and emits one `chapter` event.
  - `a later goal counts early and stays done`: 20 villagers during Landfall sets `pop-20`; dropping to 15 keeps it.
  - `winning comes after Village, once`: with every goal of the first four chapters done, one `won` event; finishing Haven emits `chapter` with `last: true` and no second `won`.
  - `quiet checking says nothing`: state changes, with no events and no log lines.
  - `Free Settlement has no goals and is never won`.
  - `every goal id is unique within its scenario`.
- [ ] **Step 3:** Implement, and replace `checkGoals` in `world.js`. Make `probe.js` print the chapter and the ids done.
- [ ] **Step 4:** Run `npm test`; the existing "a sensible player wins The First Winters" must pass without changing the test.
- [ ] **Step 5:** Run `npm run probe -- first 5` on seeds 1 to 5 and `npm run probe -- longdark 5` on three seeds. For each Haven and Long Dark number the bot never reaches, judge whether it lacks the time, never tries, or can't do it. Lower a goal only if it can't be done. Update the spec's table to match, and commit.

### Task 6: Upgrade saved villages safely

**Files:** Modify `src/sim/save.js`, `src/main.js`. Create `test/save.test.js`.

**Interfaces:** Produces `deserialize(str)`, accepting schema 1 and 2, and `saveSchema(str) -> number|null`. New worlds have `schema: 2`.

- [ ] **Step 1:** Write failing tests using `test/fixtures/save-v1.json`:
  - `an old village opens with its goods in the hall`: every total is unchanged, the storehouse is empty and accepts everything.
  - `an old village carries on`: run 3 days; loads being carried are delivered, and totals equal the sum of stores.
  - `goals already reached stay reached, quietly`: set the save's `goals` to `[true, true, false, false, false]`; `pop-10` and `survive-1` are done, `events` is empty, and the log hasn't grown.
  - `a village that had won is not told again`: `won: true` gives no `won` event after 2 seconds of play.
  - `a new save round-trips its stores and switches`.
- [ ] **Step 2:** Implement. Map old goals by position: `first` is `pop-10, survive-1, built-bakehouse, pop-20, happy-70`; `longdark` is `food-120, survive-1, pop-15, survive-2`. Then run `checkGoals(w, {quiet: true})`.
- [ ] **Step 3:** In `main.js`, before opening a schema 1 save, copy it to `fjordhaven_save_before_stores` unless that key already exists. If a save can't be opened, copy it to `fjordhaven_save_unreadable`, leave the original in place, and show `That save could not be opened. It has been kept.`
- [ ] **Step 4:** Run `npm test`; expect PASS. Commit.

### Task 7: The new panels

**Files:** Create `src/ui/panels.js`, `test/panels.test.js`. Modify `src/main.js`, `index.html`, `style.css`, `tests/e2e.mjs`.

**Interfaces:** Consumes Tasks 3 to 5. Produces functions returning HTML: `goodsBar(w)`, `storePanel(w, b)`, `moodPanel(w)`, `moodWhy(w, v)`, `goalsPanel(w)`, and `short(n)`. Controls carry `data-good`, `data-only="all|food|materials"` or `data-why`.

- [ ] **Step 1:** Write failing tests:
  - `short`: 0 gives `0`, 999 gives `999`, 1000 gives `1k`, 1240 gives `1.2k`, 12600 gives `12k`.
  - `goodsBar` shows all seven goods when each is zero, plus the food total; logs are marked `low` at 5 in autumn and not in summer.
  - `storePanel` has seven switches for a storehouse; for the hall it has none and says `Accepts everything`.
  - `goalsPanel` shows `Chapter 2 of 5: First Winter`, `7/10` for villagers, no count for surviving one winter, and only the name of the next chapter. Free Settlement shows `No goals. Build what you like.`
  - `moodPanel` shows `Happiness 54%, rising towards 73%` for those values.
- [ ] **Step 2:** Implement the panels in the look chosen in Task 1, and run the tests.
- [ ] **Step 3:** Wire them up in `main.js`:
  - The date card becomes a button that opens the happiness panel.
  - Opening any of goals, happiness or info closes the others.
  - Use one click listener on `#info` that reads the `data-` attributes. Skip refreshing a panel while a finger is down on it, and keep its scroll position across refreshes.
  - Switches are real buttons with `aria-pressed` and a label such as `Accept logs`. Save after a change.
  - `chapter` events show a banner for 4 seconds with the existing goal sound, without pausing: `Landfall complete. Next: First Winter`. For the last: `Haven complete. Fjordhaven is thriving.`
  - Change the win text to `The village is safe, with N villagers. Haven is next if you want to keep building.`
- [ ] **Step 4:** Lay it out. Messages sit in the page flow below the top bar and any open top panel, instead of at a fixed 96px. Panels have a maximum height and scroll inside it. Goods take two rows in portrait and one in landscape if they fit.
- [ ] **Step 5:** Extend `tests/e2e.mjs`. Add screens: `happiness`, `store` (storehouse panel, opened through the page's debug handle), `villager-why`, and `goals` late in the game. Add checks in portrait and landscape: the goods bar stays inside the screen with every good at 999 and at 12,600; messages don't overlap an open goals panel; holding a switch down for 1.5 seconds of refreshes and then letting go flips it once. Add a setter for `sel` to `__fjordDbg` for this.
- [ ] **Step 6:** Run `npm test` and `node tests/e2e.mjs`; expect PASS, then look at the screenshots in `e2e-kit/out/fjordhaven/`. Commit.

### Task 8: Piles outside stores

**Files:** Modify `src/render/models.js`, `src/render/view.js`. Test in `test/stores.test.js`.

**Interfaces:** Produces `pilesFor(b) -> [{k, size: 1|2|3}]` in `stores.js`, and `pileGeos() -> {good: geometry}` in `models.js`.

- [ ] **Step 1:** Write the failing test `piles show the four largest goods`: amounts 0, 1, 9, 10, 39, 40 give no pile, then sizes 1, 1, 2, 2, 3; at most four, largest first, ties in `RES` order.
- [ ] **Step 2:** Implement `pilesFor`. Model one pile per good with `Kit`, using the colours in `C`. Draw them as one `InstancedMesh` per good with room for 64, scaled by size.
- [ ] **Step 3:** Place up to four piles against the sides and back of each store, turned with the building and standing on the ground, never on the door side. Update them only when a store's piles, position or the terrain change.
- [ ] **Step 4:** Check in the preview at 402 x 874: hall and storehouse, each size, rotated, in snow. Compare draw calls (`renderer.info.render.calls`) before and after; the rise must be at most 14, counting shadows. Run `npm test` and commit.

### Task 9: Release

- [ ] **Step 1:** Add the four new modules to `SHELL`, and bump `CACHE` to `fjordhaven-v8`.
- [ ] **Step 2:** Update `CLAUDE.md`: stores, `w.stock` only written by `stores.js`, schema 2 and the backup key, chapters, the new files, and villager wishes as the parked next step. Update the how-to-play text in `index.html` with one line on store switches.
- [ ] **Step 3:** Run `npm test`, `npm run check`, `npm run lint` and `node tests/e2e.mjs`. All must pass.
- [ ] **Step 4:** In the preview at 402 x 874, load `save-v1.json` as the saved village and press Continue. Open every panel, use the switches, play through a season, reload, and confirm the switches persisted. The console must be clean.
- [ ] **Step 5:** Commit and push. Wait for the Pages build, then load the live page at 402 x 874, repeat the panel checks and confirm a clean console.
- [ ] **Step 6:** Tell Oli what can only be judged on the phone: how the switches feel to tap, and whether the piles slow it down.
