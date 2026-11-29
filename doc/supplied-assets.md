# Supplied assets

Scene One's technical demo uses supplied artwork: fan rips of commercial game sprites. One demo is
built for review, and local rehearsals and GitHub Pages use the same runtime files. A separate
artwork review clears or replaces each asset before any production release. Because every asset
has a stable ID, source and credit, it can be swapped without changing cue IDs or blocking.

## Asset promotion rule

1. **Intake.** Supplied packs land in the git-ignored `local-assets/` folder, under their original
   file names and with any credit or tag files. Audition them from there if you like, but don't
   wire them into the game from there.
2. **Promote before use.** Before a room, scene or cue uses an asset, add an entry for it to
   [`src/assets/supplied-assets.json`](../src/assets/supplied-assets.json). The entry gives the
   asset ID, the runtime file or folder, its intake source, its credit, and what uses it. Then run
   `npm run promote:assets` and commit the result in `src/assets/supplied/`. Game code resolves
   assets by ID through [`src/assets/supplied.ts`](../src/assets/supplied.ts), never by a path
   into `local-assets/`.
3. **Original and cleared assets** go straight into `src/assets/`, like the Sonic and Robotnik
   sheets.

```bash
npm run promote:assets   # copy each manifest entry from local-assets/ into src/assets/supplied/
npm run check:assets     # verify every required asset is in place
```

Promotion replaces a promoted folder wholesale, so files removed from a pack don't linger. It
keeps subfolders, and it writes `src/assets/supplied/CREDITS.md` from the manifest.

The test suite enforces the rule in CI, from a clean checkout:
[`src/assets/supplied-assets.test.ts`](../src/assets/supplied-assets.test.ts) fails if game code
imports or globs from `local-assets/`, if a sheet ID is in neither the public sheets nor the
manifest, if a manifest path leaves `src/assets/supplied/`, or if a required asset's file is
missing.

## Inventory (#99)

| Asset ID                | Runtime file        | Intake source                                                                             | Used by                                                                        |
| ----------------------- | ------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `badniks`               | `badniks.png`       | `local-assets/badniks/…Badniks.png`                                                       | Motobug, Buzz Bomber and Caterkiller in Dev One; Motobug in Dev Four's opening |
| `animals`               | `animals.png`       | `local-assets/animals/…Animals.png`                                                       | The freed animals in Dev One, Dev Two escapes and Dev Four                     |
| `mario`                 | `mario.png`         | `local-assets/mario/…Mario.png`                                                           | Mario in Dev One, Dev Two and Dev Four                                         |
| `bad-cop`               | `bad-cop/RCG_*.png` | `local-assets/bad-cop/River City Girls/Bad Cop/` (Idle, Walk, Run and Baton Smack frames) | The police officer in every room                                               |
| `recordings` (optional) | `recordings/*`      | `local-assets/recordings/`                                                                | Human dialogue takes, once recorded                                            |

Original assets need no promotion: the waterfall effect, the synthetic test takes in
`src/recordings/test-takes/`, and the caption font package. The Sonic Mania and Sonic 3 sheets in
`local-assets/other/` aren't used yet. Pending PRs add the Paper Mario Battle Extras sheet
(impact stars, #93) and the Sonic 1 Common Objects sheet (ring prop, #96).
