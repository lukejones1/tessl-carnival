# Hook a Duck

Rubber ducks float round a stream in a loop. Hook them as they pass.

## How to play

- Move the mouse left and right to line the hook up over the near side of the stream.
- Click to lower the hook. It catches the duck it lands on, if there is one
  close enough, and brings it up.
- You can't cast again until the hook is back up.
- You have 10 casts. The round ends when the last cast is back up.
- Click again on the game over screen to play another round.

## Scoring

Each duck has a number on its base, hidden until you hook it. A hooked duck
scores its number; a miss scores nothing. The eight ducks carry 1, 1, 2, 2, 3,
5, 10 and 20. A hooked duck goes back in the stream once the hook is up, so the
same duck can be caught again.

Your final score is saved to the carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `cast`, `step`, `pointOnStream`,
  `duckUnderHook`) and the `hookADuck` entry, the default export the midway finds.
- `game.test.ts`: tests for the game logic.
