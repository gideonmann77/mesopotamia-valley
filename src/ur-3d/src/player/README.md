# The player

`player.ts` moves him, `hands.ts` and `arms.ts` strike, shove, throw and show it, `camera.ts` looks, `interact.ts` decides what E does. The spec is `docs/v2/play.md` §1–§3, §10.

## What E offers: the rules

E does what the player expects from **what he is looking at**. One prompt at a time, chosen in `interactScore` (`motion.ts`):

1. **Within reach.** Farther than `radius`, behind him, behind a wall, or `prompt()` returning null: not offered.
2. **Aim first.** The offer whose thing is nearest to the middle of the view wins: degrees off the view axis, less the half-width of the thing (`size`, metres; default 0.15). The ray going through it counts as 0.
3. **`aim`** (degrees): offered only when he looks this straight at it. For things that must never appear unasked (selling, sleeping).
4. **Priority breaks ties.** A positive priority is worth at most a few degrees, never enough to beat a thing he is plainly looking at. The current offer keeps a small advantage, so that prompts do not flicker.
5. **Negative priority = last resort.** Offered only when nothing else is; aim hardly matters among these.
6. The reticle is drawn only when there is an offer, a throw is being wound up or the strike key is held (sling).

New interactables: leave `priority` out, give `size`, and put `position` on the thing itself (for a person use `onBody` in `src/play/heat-util.ts`: the point of him nearest to the look).

| Offer | id | Reach | Aim, size | Priority |
|---|---|---|---|---|
| Pay off the watchman | `heat:bribe` | 3.5 | | 10 |
| A job's step, a job on offer | `job:…` | 2.4–2.8 | | 6–12 |
| Pay for goods in hand | `pay:<owner>` | 3.2 | size 0.3, on the seller | 6 |
| Pay for the damage (30 s after) | `owe:<owner>` | 3.2 | size 0.3, on the owner | 5 |
| Something happening in the street | `happening:…` | 2.4 | | 5 |
| Game board, tavern, race, range, finds, sling, net | `squares:` `tavern:` `race:` `range:` `pursuits:` `sling:` `net:buy` | 1.9–2.6 | | 0.2–1.5 |
| Chest at home | `home:chest` | 2 | size 0.35 | 1 |
| Untie an animal (looking at the post) | `untie:…` | 1.8 | 9° | 0 |
| **Take a thing** | `prop:<id>` | 2.2 | size of the thing | 0 |
| **Sell to a man** | `trade:sell` | 3.2 | aim 12, size 0.25, on his body | 0 |
| Sleep | `home:sleep:<n>` | 2.2 | aim 16, size 0.9; not in the opening's first minute | 0 |
| Ride (any part of him), board a boat | `ride:…`, `boat:…` | 2.3–2.8 | | 0 |
| Gather mud, cast the net | `sling:mud`, `net:cast` | 3 | | −0.6, −0.7 |
| Eat or give what is in the hand or bag, change cloak | `needs:hand`, `heat:cloak`, `needs:bag` | 2 | before his eyes | −0.8, −0.9, −0.95 |
| Put a small thing back | `back:<id>` | 2 | where it stood | −1 |
| Talk to somebody | `npc:talk` | 2.4 | | −5 |

So at a stall: reticle on the jar, *Take*; on the seller's face with something to sell, *Sell*; between the two, whichever is nearer.

## Hands

Out of the picture when he stands, walks and runs. They come up from below for a blow, a shove, a throw and a climb, and hold what he carries.

## Held by a pursuer

`hindered` (0..1, written by `src/play/grapple.ts`) scales his pace; below 1 he cannot jump or crouch.
