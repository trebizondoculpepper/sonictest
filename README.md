# Green Hill Zone Camera Test

A small 2.5D machinima demo using TypeScript, Three.js, and Vite+, following the local workflow in Poker Blocks.

Live demo: <https://trebizondoculpepper.github.io/sonictest/>

Run `./dev-server.sh` from the project root and open the URL it prints. Pass `--port 5174` to choose another port. Run `npm run check` for formatting, lint, and type checks and `npm run build` for the static build.

The site opens on the Dev Rooms index (`?room=rooms`), which links to every dev room. The camera test is Dev Zero (`?room=dev0`; the old `?room=green-hill` still works). In it, use the arrow keys or A/D to move. Truck shifts the camera sideways, Dolly changes its distance, and Orbit swings it up to 15° left or right around the shot center. Play tracking shot runs a five-second walk with a camera move at the selected orbit angle.

The sky and mountains, the waterfall valley, and the tiled walking path use pixel art from the downloaded Sonic Mania Green Hill Zone sheets. The meshes sit at three world-space depths. Their scale is set independently so distant scenery fills the frame, and the perspective camera produces parallax as it moves. The character sheet is credited to the Mod.Gen Project Team; see [credits.md](credits.md) for every asset credit.
