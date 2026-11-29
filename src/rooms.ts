import { mountDevOne } from "./dev-one/room";
import { mountPerformance } from "./performance/room";
import { mountDevTwo } from "./rehearsal/room";
import { mountDevThree } from "./dev-three/room";
import { mountDevFour, mountRehearsalRoom } from "./dev-four/room";
import { loadingGag } from "./scenes/loading-gag";
import { mountScene } from "./scene";

/** A page the app can open by name with ?room=NAME. */
export interface Room {
  readonly title: string;
  /** Set for a dev room: its entry on the Dev Rooms index. */
  readonly devRoom?: { readonly name: string; readonly test: string };
  mount(root: HTMLElement): Promise<void>;
}

/** Clone a room's markup from its <template> into the root. */
function stamp(root: HTMLElement, templateId: string) {
  const template = document.querySelector<HTMLTemplateElement>(`#${templateId}`);
  if (!template) throw new Error(`Missing template #${templateId}.`);
  root.replaceChildren(template.content.cloneNode(true));
}

const greenHill: Room = {
  title: "Dev Zero — Green Hill Zone Camera Test",
  devRoom: {
    name: "Dev Zero: Green Hill Zone Camera Test",
    test: "Walk Sonic and move the camera: truck, dolly, orbit and the tracking shot.",
  },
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
  devRoom: {
    name: "Dev One: Character Test",
    test: "Pick any actor or prop and play, restart or frame-step each of its actions.",
  },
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
  devRoom: {
    name: "Dev Two: Blocking",
    test: "Bring actors on to their spots and send them off either side; release animals.",
  },
  async mount(root) {
    stamp(root, "room-dev2");
    mountDevTwo(root);
  },
};

const devThree: Room = {
  title: "Dev Three — captions",
  devRoom: {
    name: "Dev Three: Caption Demo",
    test: "Check subtitle and above-actor captions as a speaker walks around the frame.",
  },
  async mount(root) {
    stamp(root, "room-dev3");
    mountDevThree(root);
  },
};

const devFour: Room = {
  title: "Dev Four — Scene One rehearsal",
  devRoom: {
    name: "Dev Four: Rehearsal",
    test: "Play Scene One with captions and recorded lines; open the rehearsal report for gaps.",
  },
  async mount(root) {
    stamp(root, "room-dev4");
    mountDevFour(root);
  },
};

const devFive: Room = {
  title: "Dev Five — the loading gag",
  devRoom: {
    name: "Dev Five: Loading gag",
    test: "Audition Robotnik, Rocky and Caterkiller's loading gag on its own, with playback and frame steps.",
  },
  async mount(root) {
    stamp(root, "room-dev4");
    mountRehearsalRoom(root, loadingGag);
  },
};

/** One Dev Rooms index entry: the room's name, what to test there, and its address. */
export interface DevRoomEntry {
  readonly name: string;
  readonly test: string;
  readonly href: string;
}

/**
 * The Dev Rooms index, from the registry: each room that declares itself a dev room, once, at
 * the first name it's registered under (later names are aliases), in registry order.
 */
export function devRoomIndex(registry: ReadonlyMap<string, Room>): DevRoomEntry[] {
  const listed = new Set<Room>();
  return [...registry].flatMap(([key, room]) => {
    if (!room.devRoom || listed.has(room)) return [];
    listed.add(room);
    return [{ ...room.devRoom, href: `?room=${encodeURIComponent(key)}` }];
  });
}

const devRooms: Room = {
  title: "Dev rooms",
  async mount(root) {
    stamp(root, "room-index");
    const list = root.querySelector<HTMLUListElement>("#dev-rooms")!;
    list.replaceChildren(
      ...devRoomIndex(rooms).map(({ name, test, href }) => {
        const item = document.createElement("li");
        const link = document.createElement("a");
        link.href = href;
        link.textContent = name;
        const description = document.createElement("p");
        description.textContent = test;
        item.append(link, description);
        return item;
      }),
    );
  },
};

/** Every room, by the name used in ?room=NAME. Add a room by adding an entry. */
export const rooms: ReadonlyMap<string, Room> = new Map([
  ["rooms", devRooms],
  ["dev0", greenHill],
  // The camera test's original address, kept as an alias; the index lists it once, as Dev Zero.
  ["green-hill", greenHill],
  ["dev1", devOne],
  ["performance", performanceShot],
  ["dev2", devTwo],
  ["dev3", devThree],
  ["dev4", devFour],
  ["rehearsal", devFour],
  ["dev5", devFive],
]);

/** The site root lands on the Dev Rooms index. */
export const DEFAULT_ROOM = "rooms";

/** The registered room named by the URL's ?room= parameter, or the default room. */
export function roomFromUrl(search: string) {
  const name = new URLSearchParams(search).get("room") ?? DEFAULT_ROOM;
  return { name, room: rooms.get(name) };
}
