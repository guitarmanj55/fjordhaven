# Solid village release: stores, goods bar, happiness, goal chapters

Status: approved by Oli on 2027-01-01, with Free Settlement left without chapters.

Items marked **(call)** were Claude's choice, not something Oli asked for. Change any of them.

## Why

Oli stops playing once the village is safe. The chosen long-term answer, villager wishes, is parked until the basics are solid. Today the player can't see why people are happy or not, can't see every good, can't see what a store holds, and has at most five goals with no progress shown.

## Goals

1. All seven goods are always visible in the top bar.
2. Happiness explains itself, for the village and for each villager.
3. Every store has real contents, and a switch per good for what it accepts.
4. Goals come in chapters with live progress.

**Not in this release:** store limits, villager wishes and callings, floods, trade, new buildings, early-game balance changes.

**It has failed if** a player who never touches a switch finds the game harder, a saved village is lost, or the top of the phone screen feels crowded.

## Approaches considered

**What a store holds**
- Shared pile shown on every store: simplest, but every store looks identical.
- **Real contents, no limits (picked):** each store is different, and the balance is untouched.
- Real contents with limits: more planning, but a harder early game. Could be added later.

**Filtering**
- **Switches on every store (picked):** flexible and can be ignored.
- Separate woodyard, larder and granary: easy to tell apart, but lengthens the build bar and can't be changed later.

## 1. Stores

Stores are the Mead Hall and every Storehouse. Each holds its own amount of each good; the village total is always the sum of them.

**Panel when you tap a finished Storehouse**

```
Storehouse                          x
Holds 96 goods
Logs   72  [on]       Fish     0  [off]
Planks 24  [on]       Berries  0  [off]
Stone   0  [on]       Bread    0  [off]
Grain   0  [off]
[ All ]  [ Food only ]  [ Materials only ]
[ Pull down ]
```

- The Mead Hall shows its contents with no switches and the line "Accepts everything".
- Food only means fish, berries and bread. Materials only means logs, planks and stone. Grain is in neither shortcut **(call)**; it has its own switch.
- New stores accept everything. All seven can be switched off; the store then just stops receiving.

**Putting goods in**
- A worker carries a load to the nearest store that accepts it. The hall always does.
- If the switch is turned off while they are on the way, they keep the load and go to the next nearest store that accepts it.
- Goods that arrive without being carried (logs from cleared trees, pull-down refunds, a load returned when a villager's task is cancelled) go to the nearest store that accepts them.

**Taking goods out**
- Building, baking, sawing, eating and heating can use goods from any store, as now. Nobody fetches from a second store.
- Goods come first from stores that no longer accept them, then from the store nearest to where they are used. One payment may draw on several stores.
- Hungry villagers walk to the nearest store that accepts at least one food. Bakers and sawyers collect from the nearest store that accepts their ingredient.
- Which food a villager picks is unchanged: it still looks at village totals.

**Pulling a store down** moves its contents to the hall. Nothing is lost.

**How stores look:** piles outside show the contents: log stacks, plank stacks, stone heaps, grain sacks, fish barrels, berry baskets, bread crates. Each store shows its four largest goods, each pile small, medium or large (from 1, 10 and 40 goods) **(call)**. Piles are decoration: they never block walking or building, and stay clear of the door.

## 2. Goods bar

```
Logs 142  Planks 86  Stone 54  Grain 37
Fish 61   Berries 28  Bread 45  = 134 food
```

- Icons as now, in place of the words above. All seven always show, including zeros.
- Two rows in portrait, one row in landscape if it fits.
- Warnings stay as now: the food total turns red below two portions per villager; logs turn red below 6 in autumn and winter.
- It must fit at 402px with every good at 999 **(call)**. From 1,000, show "1.2k".

## 3. Happiness

Tapping the date and happiness card opens the village breakdown:

```
Happiness 54%, rising towards 73%
Everyone starts at      50
Homes                   +6   2 have no bed
Well fed                +8
Varied meals            +6   2 more kinds of food would help
Work                    +3   3 have no job
Midsummer Pole           0   nobody lives near one
```

- Mood moves gradually, so today's number and the sum of the reasons often differ. The heading shows both: "rising towards", "falling towards" or "steady".
- Village lines are averages across villagers. The note gives the cause, counted in people where that makes sense.
- A Warmth line appears in winter or while anyone is still cold.
- Tapping a villager shows the same lines for that person under their Mood bar, collapsed behind a "Why?" button so the panel stays short **(call)**.
- The breakdown must come from the same calculation that sets mood, never a second copy. The effects on mood don't change.

## 4. Goal chapters

One chapter shows at a time, with live counts. Finished chapters collapse to a ticked line; the next one's name is visible but not its goals.

```
Chapter 2 of 5: First Winter
done  Store 40 logs
  o   Store 60 portions of food     42/60
  o   Grow to 10 villagers           7/10
  o   Survive the first winter
Next: Hamlet
```

| Chapter | The First Winters | The Long Dark |
|---|---|---|
| Landfall | 2 cottages; a woodcutter; a forager or fishing hut | 2 cottages; a woodcutter; a fishing hut |
| First Winter | 40 logs; 60 food; 10 villagers; survive a winter | 60 logs; 120 food; survive a winter |
| Hamlet | sawmill; farm; bakehouse | sawmill; bakehouse; 15 villagers |
| Village | 20 villagers; 70% happiness; 3 kinds of food in store | survive a second winter; 60% happiness |
| Haven | 30 villagers; 80% happiness; survive 3 winters; 20 tiles of cobbled road | 25 villagers; 75% happiness; survive 3 winters |

- Free Settlement has no chapters, goals or win screen, as now. Its goals panel keeps the line "No goals. Build what you like."
- All of today's goals are kept. The numbers are starting points, to be tuned with the scripted player. If a goal proves unreachable, lower the goal; don't change the game's difficulty.
- A goal counts as soon as it is met, even in a later chapter, and stays done afterwards.
- Happiness goals keep today's rule of needing at least 8 villagers.
- Finishing a chapter shows a banner with a sound and doesn't pause the game.
- The existing win screen appears after Village, roughly where winning is today. Haven is for carrying on, and finishing it shows its own banner **(call)**.

## Panels and messages

- Only one of goals, happiness and the building or villager panel is open at a time.
- Messages appear below the top bar and below any open top panel, never over it. Today they overlap the goals panel.

## Saved villages

- Existing saves are upgraded when opened: all goods start in the hall, storehouses accept everything, goals already reached stay reached.
- Goals an existing village already meets are ticked quietly on opening, without a run of banners. A village that has already won doesn't get the win screen again.
- Keep one untouched copy of the save from before the upgrade.
- Today, a save that can't be read is erased. Change that: keep it and say it couldn't be opened **(call)**.

## Notes for the builder

- All goods changes go through one small module in `src/sim/` (add, take, move). Nothing else edits amounts directly. Today that happens in `buildings.js`, `villagers.js` and `world.js`.
- `src/sim/` stays pure and deterministic, and goal and mood numbers live in data.
- No new dependencies. Any new file goes in the `SHELL` list in `sw.js`.
- Before writing interface code, mock up the top bar, store panel, happiness panel and goals panel at 402px wide for Oli to pick from.
- The uncommitted lint tidy-up already in the folder gets its own commit first **(call)**.

## Done means

- With no switches touched, the scripted player's seeded runs give the same population and village goods, day by day, as before the change.
- The village total equals the sum of all stores through a long run that includes building, pulling down and switching.
- Tests cover refused loads, a switch changed mid-walk, draining refused goods first, pulling down a full store, and upgrading a real save made by the current version.
- The mood breakdown adds up to the target mood for every villager.
- The scripted player still wins The First Winters in the existing test.
- The phone check passes with the store, happiness and goals panels listed as screens, portrait and landscape, online and offline, with 44px touch targets.
- The live page is checked at 402 x 874 after release.

## Chosen look

Picked by Oli on 2027-01-01 from mockups at 402px wide:

- **Goods bar:** one shelf across the screen, eight columns, icon above number. Fish, berries and bread share a tinted group that ends with the food total in gold.
- **Storehouse:** a grid of crates, four across. Tap a crate to accept (solid, green outline) or refuse (dashed, dimmed) that good. Shortcut buttons underneath.
- **Happiness:** a bar per reason showing how much of the possible gain is reached, with the note underneath. The 50 everyone starts at is a small line below the bars.
- **Goals:** a trail of the five chapters across the top, with a progress bar for each goal in the current one.
