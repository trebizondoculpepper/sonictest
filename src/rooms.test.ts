import { describe, expect, it } from "vitest";
import { DEFAULT_ROOM, roomFromUrl, rooms } from "./rooms";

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
