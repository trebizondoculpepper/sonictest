# Hillside Camera Test

A small 2.5D machinima demo using TypeScript, Three.js, and Vite+, following the local workflow in Poker Blocks.

Run `./dev-server.sh` from the project root and open the URL it prints. Pass `--port 5174` to choose another port. Run `npm run check` for formatting, lint, and type checks and `npm run build` for the static build.

Use the arrow keys or A/D to move. Truck shifts the camera sideways, Dolly changes its distance, and Play tracking shot runs a five-second walk with a camera move.

The sky, distant cliffs, waterfalls, walkable ledge, and foreground foliage use textured meshes at different world-space depths. A perspective camera projects them. At the default camera position, a plane 36 units behind the path is three times farther from the lens, so its contents need three times the world-space size to retain the same apparent size. The scenery is drawn for this demo. The character sheet is credited to the Mod.Gen Project Team.
