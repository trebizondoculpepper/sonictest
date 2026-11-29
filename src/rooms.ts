import { mountDevOne } from "./dev-one/room";
import { mountPerformance } from "./performance/room";
import { mountDevTwo } from "./rehearsal/room";
import { mountDevThree } from "./dev-three/room";
import { mountDevFour } from "./dev-four/room";
import { mountScene } from "./scene";

/** A page the app can open by name with ?room=NAME. */
export interface Room {
  readonly title: string;
  mount(root: HTMLElement): Promise<void>;
}

/** Clone a room's markup from its <template> into the root. */
function stamp(root: HTMLElement, templateId: string) {
  const template = document.querySelector<HTMLTemplateElement>(`#${templateId}`);
  if (!template) throw new Error(`Missing template #${templateId}.`);
  root.replaceChildren(template.content.cloneNode(true));
}

const greenHill: Room = {
  title: "Green Hill Zone Camera Test",
  async mount(root) {
    stamp(root, "room-green-hill");
    const find = <T extends Element>(selector: string) => root.querySelector<T>(selector)!;
    await mountScene(
      find<HTMLElement>("#viewport"),
      find<HTMLButtonElement>("#play"),
      find<HTMLInputElement>("#truck"),
      find<HTMLInputElement>("#dolly"),
      find<HTMLInputElement>("#orbit"),
      find<HTMLOutputElement>("#orbit-angle"),
    );
  },
};

const devOne: Room = {
  title: "Character Test Room",
  async mount(root) {
    stamp(root, "room-dev1");
    mountDevOne(root);
  },
};

const performanceShot: Room = {
  title: "The inspection — wide",
  async mount(root) {
    stamp(root, "room-performance");
    mountPerformance(root);
  },
};

const devTwo: Room = {
  title: "Dev Two",
  async mount(root) {
    stamp(root, "room-dev2");
    mountDevTwo(root);
  },
};

const devThree: Room = {
  title: "Dev Three — captions",
  async mount(root) {
    stamp(root, "room-dev3");
    mountDevThree(root);
  },
};

const devFour: Room = {
  title: "Dev Four — Scene One rehearsal",
  async mount(root) {
    stamp(root, "room-dev4");
    mountDevFour(root);
  },
};

/** Every room, by the name used in ?room=NAME. Add a room by adding an entry. */
export const rooms: ReadonlyMap<string, Room> = new Map([
  ["green-hill", greenHill],
  ["dev1", devOne],
  ["performance", performanceShot],
  ["dev2", devTwo],
  ["dev3", devThree],
  ["dev4", devFour],
  ["rehearsal", devFour],
]);

export const DEFAULT_ROOM = "green-hill";

/** The registered room named by the URL's ?room= parameter, or the default room. */
export function roomFromUrl(search: string) {
  const name = new URLSearchParams(search).get("room") ?? DEFAULT_ROOM;
  return { name, room: rooms.get(name) };
}
