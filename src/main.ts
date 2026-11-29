import "./app.css";
import { roomFromUrl, rooms } from "./rooms";
import { appVersion } from "./version";

// Set first, so the version shows while a room loads and if it fails.
document.querySelector("#version")!.textContent = `v${appVersion}`;

const app = document.querySelector<HTMLElement>("#app")!;

function showStatus(...content: (Node | string)[]) {
  const status = document.createElement("p");
  status.id = "status";
  status.setAttribute("role", "status");
  status.append(...content);
  app.replaceChildren(status);
}

const { name, room } = roomFromUrl(window.location.search);

if (room) {
  document.title = room.title;
  room.mount(app).catch((error: unknown) => {
    console.error(error);
    showStatus("The scene could not load. Check that WebGL is available and reload.");
  });
} else {
  const links = [...rooms.keys()].flatMap((key, index) => {
    const link = document.createElement("a");
    link.href = `?room=${encodeURIComponent(key)}`;
    link.textContent = key;
    return index === 0 ? [link] : [", ", link];
  });
  showStatus(`There is no room called "${name}". Available rooms: `, ...links, ".");
}
