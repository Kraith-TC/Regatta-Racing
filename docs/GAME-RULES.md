# Race rules (defaults, all adjustable in Settings)

A "step" is the distance for one normal correct answer.

| Result | Distance |
|---|---|
| Correct, fastest | 1 step + 50 % (Fast bonus) |
| Correct, slower | between 1.5 and 1 step, by answer order |
| No answer | 30 % of a step |
| Wrong | 10 % of a step (boat sputters) |

- Finish line = `questions × 1.5 × 75 %` steps, so a boat that is always right finishes around question 18 of 20.
- The race ends when a boat crosses the line (after the boats stop) or when the questions run out (furthest wins).
- **Item box**: on questions marked hard in the CSV, and every N-th question if *Item box every N* > 0.
  If the bank has no hard questions at all, every 4th question gets a box.
  Everyone who answers it correctly gets an item (chances: shield 30, rocket 40, banana 30).
  A player who already holds an item gets +0.25 step instead.
- 🚀 Rocket: hits the boat right ahead, pushes it back 80 % of a step. Fired by the leader = +0.45 step boost.
- 🍌 Banana: hits the boat right behind (the last boat throws it forward), pushes back 50 %.
- 🛡️ Shield: blocks the next rocket or banana; lasts 3 questions.
- Late joiners start level with the last boat.
- Teacher fixes: 👥 panel → ⏪ / ⏩ move a boat one step, ✕ removes a player. ↩️ Undo reverts the last answer reveal.
