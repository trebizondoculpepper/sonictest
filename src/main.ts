import "./app.css";
import { mountScene } from "./scene";

const viewport = document.querySelector<HTMLElement>("#viewport")!;

mountScene(
  viewport,
  document.querySelector<HTMLButtonElement>("#play")!,
  document.querySelector<HTMLInputElement>("#truck")!,
  document.querySelector<HTMLInputElement>("#dolly")!,
  document.querySelector<HTMLInputElement>("#orbit")!,
  document.querySelector<HTMLOutputElement>("#orbit-angle")!,
).catch((error: unknown) => {
  console.error(error);
  const status = document.createElement("p");
  status.id = "status";
  status.setAttribute("role", "status");
  status.textContent = "The scene could not load. Check that WebGL is available and reload.";
  viewport.replaceChildren(status);
});
