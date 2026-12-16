# Heist of the Blindeye Auction

[![Best Stealth Game](https://img.shields.io/badge/make.fun-best%20stealth%20game-c9602f)](https://make.fun)
[![License: MIT](https://img.shields.io/badge/license-MIT-2f6b8f)](LICENSE)
[![No dependencies](https://img.shields.io/badge/dependencies-none-6a8f4f)](game/index.html)
[![Rounds](https://img.shields.io/badge/rounds-14-d8a24a)](game/data/rounds.js)

A top-down stealth heist game for the browser, made for make.fun's *best stealth game*
bounty. Fourteen rounds of the desert observatory at sunrise: lift the star plates, bank
them before the watch wakes, and slip out unseen.

## Play

    node serve.ts
    # open http://localhost:8080

Desktop Chrome, keyboard only:

| Key | Action |
| --- | --- |
| WASD / arrows | move |
| Shift | sprint |
| C | crouch |
| E | interact (bank, exit, lift) |
| Q | throw a chime |
| R | drop a rope |

## The game

- **Guards with vision cones** that a wall, crate or tent blocks, seven kinds of sentry
  (`watcher`, `rover`, `drafter`, `dowser`, `captain`, `lantern`, `archivist`), 72 named ones
  across the rounds, each with a patrol you can learn.
- **Suspicion** that fills as a guard sees you, with a roster that shows every sentry by
  name, a near miss that recovers if you break sight in time, and an alarm that locks the
  gate when it fills.
- **Cover**: shadow patches, tents, crates and caravans; crouch to hide.
- **Noise** that carries: sprinting and throwing a chime pull ears toward it, and masking
  wind chimes cover your steps.
- **Loot that weighs**: carrying star plates slows you, and a catch costs exactly what you
  carry (the HUD shows BANK against CARRY).
- **The bank and the exit**: bank plates to keep them, and leave with the purse.
- Par time and loot stars per round, a bazaar of tools between rounds, and a final tally.

## Layout

    main.ts            the hand-in program: writes /output with the game and its dossier
    serve.ts           a static server for game/
    shots.json         how each screenshot was taken
    game/              the game itself: index.html and ES modules, no library
      src/             config, world, level, guards, collide, render, audio, input, save, main
      data/rounds.js   the fourteen rounds
      tools/           the round linter, the playtest bot and the map helpers
    screenshots/       four renders of the game, the cover first
    vendor/            make.fun's dossier library (the kit's copy, unchanged)

## Hand in

    mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

Then check it with the kit CLI (`node cli/makefun.mjs check --repo . --worktree`).

## About

Made with [make.fun](https://make.fun) by Abkhas. Topic: `makefun`.

## License

MIT, see [LICENSE](LICENSE).
