# Rollercoaster

Ride the coaster from the station to the finish over five hills, as fast as you
dare, without flying off the top of a hill.

## How to play

- Hold the mouse button down on the game, or hold Space, to boost the car.
  Let go to coast.
- Gravity speeds the car up downhill and slows it uphill. A chain under the
  track keeps it creeping forward, so it never stops.
- If the car goes over a crest too fast, it flies off the track and the ride
  ends. Bigger, longer hills can take more speed.
- The ride ends when the car reaches the finish or flies off. Click or press
  Space on the end screen to ride again.

## Scoring

- **Distance:** 1 point for every 10 px of track covered. The whole track is
  4850 px, so reaching the finish is worth 485 points.
- **Time bonus:** reach the finish in under 30 seconds and you also get 20
  points for every second under 30, rounded down. Coasting the whole way takes
  about 40 seconds and earns no bonus.
- Flying off the track keeps the distance points you had, with no time bonus.

Your final score is saved to the carnival's score board when the ride ends.

## Files

- `game.ts`: the ride's logic (`createState`, `step`, `setBoost`, `trackAt`,
  `fliesOff`, `distancePoints`, `timeBonus`) and the `rollercoaster` entry, the
  default export the midway finds.
- `game.test.ts`: tests for the ride's logic.
