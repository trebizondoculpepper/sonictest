# Private demo assets

Scene One's technical demo uses supplied artwork that is not cleared for public distribution.
Legal owns clearance for any future publication. Until then, that artwork stays out of the public
Git repository and out of GitHub Pages, and the demo is built privately.

## Asset promotion rule

1. **Intake.** Supplied packs land in the git-ignored `local-assets/` folder, under their original
   file names and with any credit or tag files. Audition them from there if you like, but don't
   wire them into the game from there.
2. **Promote before use.** Before a room, scene or cue uses an asset, add an entry for it to
   [`src/assets/private-assets.json`](../src/assets/private-assets.json). An entry gives the asset
   ID, the staged file or folder, its intake source, its credit, and what uses it. Then stage it
   (below). Game code resolves the asset by ID through
   [`src/assets/private.ts`](../src/assets/private.ts), never by a path into `local-assets/`.
3. **Cleared assets** go straight into `src/assets/` and are committed, like the Sonic and Robotnik
   sheets.

The test suite enforces the rule:
[`src/assets/private-assets.test.ts`](../src/assets/private-assets.test.ts) fails if game code
imports or globs from `local-assets/`, if a sheet ID is in neither the public sheets nor the
manifest, or if a manifest path leaves the private directory. Where the assets are staged, it
also fails on any that are missing.

## Staging and building

```bash
npm run stage:private    # copy each manifest entry from local-assets/ into src/assets/private/
npm run check:private    # verify every required asset is staged
npm run dev              # local rehearsal, using the staged assets
npm run build:private    # stage, then build the private demo into dist-private/
```

`src/assets/private/` and `dist-private/` are git-ignored. Staging also writes
`src/assets/private/CREDITS.md` from the manifest, so credits travel with the files.

`npm run dev`, the tests and `npm run build:private` (`--mode private`) read the staged files. A
plain `npm run build`, which is what GitHub Pages deploys, swaps them for an empty set (see
`privateAssets()` in `vite.config.ts`). Public builds contain none of them, and the rooms fall
back to their timed captions and rehearsal report entries, as they would for any missing
artwork.

## Inventory (#99)

| Asset ID                | Staged as            | Intake source                                                                                 | Used by                                                               |
| ----------------------- | -------------------- | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `badniks`               | `badniks.png`        | `local-assets/badniks/…Badniks.png`                                                           | Motobug and Buzz Bomber in Dev One, and Motobug in Dev Four's opening |
| `animals`               | `animals.png`        | `local-assets/animals/…Animals.png`                                                           | The freed animals in Dev One, Dev Two escapes and Dev Four            |
| `mario`                 | `mario.png`          | `local-assets/mario/…Mario.png`                                                               | Mario in Dev One, Dev Two and Dev Four                                |
| `bad-cop`               | `bad-cop/RCG_*.png`  | `local-assets/bad-cop/River City Girls/Bad Cop/` (the Idle, Walk, Run and Baton Smack frames) | The police officer in every room                                      |
| `common-objects`        | `common-objects.png` | `local-assets/other/…Objects (Common).png`                                                    | The ring prop's Spin and Despawn (Dev One)                            |
| `recordings` (optional) | `recordings/*`       | `local-assets/recordings/`                                                                    | Human dialogue takes, once they're recorded                           |

The Sonic Mania and Sonic 3 sheets in `local-assets/other/` aren't wired into any room yet. Add a manifest entry when a
ticket first uses one. Active effects (the waterfall) and audio (the synthetic test takes) are
original and committed, so they need no staging.
