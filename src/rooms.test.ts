import { describe, expect, it } from "vitest";
import { DEFAULT_ROOM, devRoomIndex, roomFromUrl, rooms } from "./rooms";

describe("room addressing", () => {
  it("opens the default room without a parameter", () => {
    expect(roomFromUrl("")).toEqual({ name: DEFAULT_ROOM, room: rooms.get(DEFAULT_ROOM) });
  });

  it("opens a registered room by name", () => {
    expect(roomFromUrl("?room=green-hill").room).toBe(rooms.get("green-hill"));
  });

  it("reports an unknown room by name", () => {
    expect(roomFromUrl("?room=nowhere")).toEqual({ name: "nowhere", room: undefined });
  });
});

describe("dev rooms index", () => {
  it("is the landing page, and Dev Zero keeps its green-hill address", () => {
    expect(roomFromUrl("").room).toBe(rooms.get("rooms"));
    expect(roomFromUrl("?room=green-hill").room).toBe(rooms.get("dev0"));
    expect(roomFromUrl("?room=dev0").room?.title).toBe("Dev Zero — Green Hill Zone Camera Test");
  });

  it("lists every dev room once, at its first address, from the registry", () => {
    const entries = devRoomIndex(rooms);
    expect(entries.map(({ name, href }) => [name, href])).toEqual([
      ["Dev Zero: Green Hill Zone Camera Test", "?room=dev0"],
      ["Dev One: Character Test", "?room=dev1"],
      ["Dev Two: Blocking", "?room=dev2"],
      ["Dev Three: Caption Demo", "?room=dev3"],
      ["Dev Four: Rehearsal", "?room=dev4"],
      ["Dev Five: Loading gag", "?room=dev5"],
    ]);
    for (const { href, test } of entries) {
      expect(roomFromUrl(href).room?.devRoom).toBeDefined();
      expect(test.length).toBeGreaterThan(0);
    }
  });

  it("picks up a newly registered dev room without a second list", () => {
    const extra = { title: "X", devRoom: { name: "Dev Five", test: "t" }, mount: async () => {} };
    const entries = devRoomIndex(new Map([...rooms, ["dev5", extra]]));
    expect(entries.at(-1)).toEqual({ name: "Dev Five", test: "t", href: "?room=dev5" });
  });

  it("opens at ?room=rooms", () => {
    expect(roomFromUrl("?room=rooms").room?.title).toBe("Dev rooms");
  });
});
