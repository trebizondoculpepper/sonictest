import {
  TIMELINE_FPS,
  type PendingBlocking,
  type CueBlocking,
  type SceneBlocking,
} from "../blocking/types";
import { animalsSheetUrl } from "../sprites/animals-sheet";
import { badniksSheetUrl } from "../sprites/badniks-sheet";
import { paperMarioExtrasUrl } from "../sprites/assets";
import { marioSheetUrl } from "../sprites/mario-sheet";

const withArtwork = (artwork: string | undefined, cue: CueBlocking, fallback: PendingBlocking) =>
  artwork ? cue : fallback;

/**
 * Rehearsal blocking for doc/scripts/scene-one.md: every beat of Scene One in screenplay order,
 * at 24 fps. Wired cues use the cast's declared capabilities; unfinished beats are pending
 * placeholders that name what is missing. Timing is a first pass (5391 frames, about
 * 225 s) to be retimed against the scratch read; each comment gives the line in
 * doc/scripts/sonic-the-hedgemony.md.
 */

/** The frames Sonic pays each fine: his balance drops and his rings scatter on the same frame. */
const FIRST_FINE = 4695;
const SECOND_FINE = 5094;

/** The "Look!" that closes Sonic's burrows line, where Rocky reaches Robotnik. */
const LOOK = 3045;

/** The two Baton Smacks, and the frames from each swing's start to its contact. */
const FIRST_SWING = 5313;
const SECOND_SWING = 5340;
const CONTACT = 7;

/** A timed caption standing in for a beat whose artwork this checkout lacks. */
const pendingAt = (start: number, length: number, pending: string): PendingBlocking => ({
  pending,
  start,
  end: start + length,
});
const marioArtwork = (cue: CueBlocking, fallback: PendingBlocking) =>
  withArtwork(marioSheetUrl, cue, fallback);
const hitArtwork = (cue: CueBlocking, fallback: PendingBlocking) =>
  withArtwork(marioSheetUrl && paperMarioExtrasUrl, cue, fallback);

export const sceneOneBlocking: SceneBlocking = {
  screenplay: "doc/scripts/scene-one.md",
  set: "green-hill-day",
  camera: "wide",
  fps: TIMELINE_FPS,
  // Mario comes in from Stage Left and stops near the left edge (5%), clear of Sonic. The goal
  // signpost stands just left of Sonic's Left Spot, between them. The officer stands at 55%, a
  // little right of centre.
  marks: {
    "badnik-impact": 65,
    "mario-stop": 5,
    // Where the officer stands to swing at Mario: five points to his right.
    "baton-mark": 10,
    "rocky-stop": 61,
    "robotnik-loading": 70,
    "rocky-drop": 74,
    "signpost-stop": 25,
    // Beside the signpost, where Sonic stands to tap it.
    "signpost-tap": 30,
    "officer-stop": 55,
    // Where Robotnik steps in to make his point, a little nearer the officer.
    "robotnik-point": 63,
  },
  opening: {
    sonic: "offstage",
    "police-officer": "offstage",
    robotnik: "offstage",
    mario: "offstage",
    // Already in place, showing Eggman's face until the "This?" spin (#79).
    signpost: { mark: "signpost-stop", cycle: "eggman", facing: "right" },
  },
  beats: {
    "badnik-trundles": withArtwork(
      badniksSheetUrl,
      { from: "stage-left", to: "badnik-impact", start: 12, arrive: 84, cycle: "trundle" },
      {
        pending: "Motobug artwork unavailable.",
        start: 12,
        end: 66,
      },
    ), // line 5
    "sonic-dashes-in": {
      from: "stage-right",
      to: "left-spot",
      start: 72,
      arrive: 92,
      cycle: "dash",
      arrivalFacing: "right",
    },
    // Sonic bursts through Motobug: he curls into his spinning ball before contact, is spinning
    // at the impact frame (84, when his dash passes the Badnik Impact mark and Motobug goes),
    // rolls on to the Left Spot and uncurls there into his idle, facing the freed rabbit.
    "sonic-bursts": {
      start: 78,
      hold: 14,
      cycle: "spin",
    }, // line 5
    // On the impact frame Sonic's spin crosses Motobug: it is replaced by the flash and smoke and
    // leaves the stage as the smoke clears, before Pocky pops free.
    "motobug-destroyed": withArtwork(
      badniksSheetUrl,
      { start: 84, hold: 10, cycle: "destruction" },
      {
        pending: "Motobug artwork unavailable.",
        start: 84,
        end: 94,
      },
    ),
    "motobug-disappears": withArtwork(
      badniksSheetUrl,
      // Leaves (without moving) over exactly the destruction's frames, so it is offstage the
      // moment the smoke clears and never shows intact in between.
      { to: "badnik-impact", start: 84, arrive: 94, cycle: "hold" },
      {
        pending: "Motobug artwork unavailable.",
        start: 84,
        end: 94,
      },
    ),
    "rabbit-tumbles": withArtwork(
      animalsSheetUrl,
      {
        release: "badnik-impact",
        exit: "stage-right",
        // Pocky's Tumble trait spins him once in his freed pose through the pop.
        start: 96,
      },
      {
        pending: "Rabbit artwork unavailable.",
        start: 96,
        end: 120,
      },
    ), // line 7
    "rabbit-free": { start: 126, hold: 51 }, // line 11
    "sonic-safe": { start: 183, hold: 51, placement: "above" }, // line 15
    "sonic-v-sign": {
      start: 240,
      hold: 24,
      // His raised hand plays the V-sign for this pass; a full-body pose follows only if it
      // doesn't sell the joke.
      cycle: "v-sign",
    }, // line 17
    "sonic-catchphrase": { start: 270, hold: 51 }, // line 21
    "officer-calls": { start: 327, hold: 60 }, // line 25
    "sonic-freezes": { at: 393 }, // line 27
    "officer-enters": {
      from: "stage-right",
      to: "officer-stop",
      start: 399,
      arrive: 447,
      cycle: "walk",
      arrivalFacing: "left",
    }, // line 27
    "officer-ask": { start: 453, hold: 123, placement: "above" }, // line 31
    "sonic-say-what": { start: 582, hold: 42 }, // line 35
    "officer-outlawed": { start: 630, hold: 87 }, // line 39
    "sonic-catchphrase-quote": { start: 723, hold: 78 }, // line 43
    "officer-warning": { start: 807, hold: 51 }, // line 47
    "sonic-protest": { start: 864, hold: 240 }, // line 51
    // Arms flung out as he starts his protest.
    "sonic-protests": { start: 870, hold: 36, cycle: "protest" },
    "officer-smart": { start: 1110, hold: 177 }, // line 55
    "sonic-running": { start: 1293, hold: 69 }, // line 59
    "officer-sign": { start: 1368, hold: 141 }, // line 63
    // Just before "this?" Sonic turns to the signpost on his left and takes one walk cycle (36
    // ticks, about 15 frames) to the tap mark beside it. The signpost spins from Eggman to his
    // V-sign on his arrival frame, implying the tap; its turns (96 ticks, 38.4 frames) finish by
    // the line's first frame, where a freeze holds the V-sign face for the rest of the scene.
    // Sonic walks one cycle back and settles facing the officer before he speaks.
    "sonic-faces-signpost": { at: 1455, toward: "signpost-stop" },
    "sonic-steps-to-signpost": {
      from: "left-spot",
      to: "signpost-tap",
      start: 1461,
      arrive: 1476,
      cycle: "walk",
      arrivalFacing: "left",
    },
    "signpost-spins": { start: 1476, hold: 45, cycle: "spin" },
    "sonic-steps-back": {
      from: "signpost-tap",
      to: "left-spot",
      start: 1482,
      arrive: 1497,
      cycle: "walk",
      arrivalFacing: "right",
    },
    "sonic-this": { start: 1515, hold: 36 }, // line 67
    "signpost-holds-v-sign": { at: 1515 },
    "sonic-holds-v-sign": {
      start: 1557,
      hold: 24,
      cycle: "v-sign",
    }, // line 69
    "officer-pushing": { start: 1587, hold: 87 }, // line 73
    "sonic-peace": { start: 1680, hold: 51 }, // line 77
    "officer-angle": { start: 1737, hold: 69 }, // line 81
    "robotnik-calls": { start: 1812, hold: 36 }, // line 87
    // The officer turns toward Robotnik's offstage voice as he speaks; Sonic follows after it.
    "officer-turns-to-voice": { at: 1812, toward: "stage-right" },
    // Robotnik calls from offstage right: Sonic and the officer turn toward his voice.
    "all-turn": { at: 1854, toward: "stage-right" }, // line 89
    "robotnik-enters": {
      from: "stage-right",
      to: "right-spot",
      start: 1872,
      arrive: 1944,
      cycle: "walk",
      arrivalFacing: "left",
    }, // line 89
    // Caterkiller trails Robotnik in and settles compact behind him, near 75%.
    "caterkiller-trails": {
      from: "stage-right",
      to: "far-right-spot",
      start: 1890,
      arrive: 1968,
      cycle: "crawl",
    },
    // On arrival Robotnik smiles warmly (Laugh's first frame, held) and the officer settles at
    // ease (Idle's first frame, held) on the same frame, through to his "Ah Doctor Robotnik."
    "robotnik-smiles": { start: 1950, hold: 30, cycle: "smile" }, // line 89
    // The held Idle frame barely differs from his Idle loop in the wide shot, so it stands in.
    "officer-relaxes": {
      start: 1950,
      hold: 30,
      cycle: "settled",
      standIn:
        "The officer visibly relaxes. Needs a relaxed pose (shoulders dropped, baton lowered); a held Idle frame stands in.",
      standInHold: 30,
    }, // line 89
    "officer-ah": { start: 1980, hold: 51 }, // line 93
    "robotnik-thanks": { start: 2037, hold: 240 }, // line 97
    // Dialogue accents: a held smile as he thanks the officer, then back to Idle.
    "robotnik-thanks-smile": { start: 2040, hold: 36, cycle: "smile" },
    // The officer's attention follows the argument: to Sonic as he objects, back to Robotnik.
    "officer-turns-to-sonic": { at: 2280, toward: "left-spot" },
    "sonic-torturers": { start: 2283, hold: 78 }, // line 101
    // A shout on the outraged line.
    "sonic-shouts": { start: 2286, hold: 30, cycle: "shout" },
    "officer-turns-to-robotnik": { at: 2364, toward: "right-spot" },
    "robotnik-framing": { start: 2367, hold: 114 }, // line 105
    "officer-turns-to-sonic-trapped": { at: 2487, toward: "left-spot" },
    "sonic-trapped": { start: 2487, hold: 132 }, // line 109
    "officer-turns-to-robotnik-hurtful": { at: 2625, toward: "right-spot" },
    "robotnik-hurtful": { start: 2625, hold: 222 }, // line 113
    // Shocked on the opening of the hurtful line, held briefly.
    "robotnik-hurt": { start: 2625, hold: 30, cycle: "shocked" },
    "officer-turns-to-sonic-burrows": { at: 2853, toward: "left-spot" },
    "sonic-burrows": { start: 2853, hold: 204 }, // line 117
    // Rocky waddles in from the left during Sonic's line and reaches Robotnik on "Look!".
    "rocky-crosses": {
      from: "stage-left",
      to: "rocky-stop",
      start: LOOK - 72,
      arrive: LOOK,
      cycle: "hop",
      arrivalFacing: "right",
    },
    // His raised hand on "Look!", drawing attention to Rocky.
    "sonic-points": { start: LOOK - 12, hold: 24, cycle: "v-sign" },
    // On "Look!" Robotnik reaches for Rocky, picks him up and carries him to the loading mark in
    // front of the Caterkiller. He turns his back (no rear-facing pose yet, so it's captioned) and
    // tinkers at loading him. Rocky cries "Help.", slips free and flops off right, and Robotnik
    // strolls back to his spot before "See?!". The sequence auditioned in Dev Five, tightened.
    "robotnik-reaches": { start: LOOK, hold: 12, cycle: "reach" }, // line 119
    // Rocky is tucked behind Robotnik once he turns his back to load him.
    "robotnik-picks-up-rocky": { start: LOOK + 6, hold: 72, behindFrom: LOOK + 36 },
    "robotnik-carries-rocky": {
      from: "right-spot",
      to: "robotnik-loading",
      start: LOOK + 12,
      arrive: LOOK + 36,
      cycle: "walk",
      arrivalFacing: "right",
    },
    "robotnik-turns-away": {
      pending: "No rear-facing pose in his sheet; needs a back-view pose.",
      start: LOOK + 36,
      end: LOOK + 48,
    },
    "robotnik-fidgets": { start: LOOK + 36, hold: 42, cycle: "tinkering" },
    "robotnik-loads-rocky": {
      pending: "Needs a loading pose.",
      start: LOOK + 36,
      end: LOOK + 78,
    },
    "officer-turns-to-rocky": { at: 3117, toward: "rocky-drop" },
    "rocky-help": { start: 3117, hold: 36 }, // line 123
    // Without the supplied animals sheet, Rocky has no escape movement, so it's captioned instead.
    "rocky-wriggles-free": withArtwork(
      animalsSheetUrl,
      { release: "rocky-drop", exit: "stage-right", start: LOOK + 78 },
      {
        pending: "Supplied animals artwork unavailable.",
        start: LOOK + 78,
        end: LOOK + 102,
      },
    ),
    "robotnik-returns": {
      from: "robotnik-loading",
      to: "right-spot",
      start: LOOK + 84,
      arrive: LOOK + 108,
      cycle: "walk",
      arrivalFacing: "left",
    },
    "officer-turns-to-sonic-see": { at: 3159, toward: "left-spot" },
    "sonic-see": { start: 3159, hold: 36 }, // line 127
    "officer-opinion": { start: 3201, hold: 204 }, // line 131
    "sonic-displaced": { start: 3411, hold: 168 }, // line 135
    "officer-promised": { start: 3585, hold: 186 }, // line 139
    "sonic-1991": { start: 3777, hold: 105 }, // line 143
    "officer-turns-to-robotnik-rhetoric": { at: 3888, toward: "right-spot" },
    "robotnik-rhetoric": { start: 3888, hold: 159 }, // line 147
    // On "This sort of rhetoric" he steps in toward the officer, and back once he's made it.
    "robotnik-steps-in": {
      from: "right-spot",
      to: "robotnik-point",
      start: 3912,
      arrive: 3927,
      cycle: "walk",
      arrivalFacing: "left",
    },
    "robotnik-steps-back": {
      from: "robotnik-point",
      to: "right-spot",
      start: 4029,
      arrive: 4047,
      cycle: "walk",
      arrivalFacing: "left",
    },
    "officer-turns-to-sonic-not-charging": { at: 4053, toward: "left-spot" },
    "officer-not-charging": { start: 4053, hold: 240 }, // line 151
    "sonic-thank-god": { start: 4299, hold: 42 }, // line 155
    // He looks up to the heavens on "Thank God."
    "sonic-looks-up": { start: 4299, hold: 36, cycle: "look-up" },
    "officer-resolution": { start: 4347, hold: 87 }, // line 159
    "sonic-what": { start: 4440, hold: 36 }, // line 163
    // A look out at the camera on "What?"
    "sonic-glances": { start: 4440, hold: 30, cycle: "glance" },
    "officer-turns-to-robotnik-compensation": { at: 4482, toward: "right-spot" },
    "robotnik-compensation": { start: 4482, hold: 132 }, // line 167
    // A held smile on "Though naturally I will accept it."
    "robotnik-accepts": { start: 4566, hold: 36, cycle: "smile" },
    "officer-turns-to-sonic-fifty": { at: 4620, toward: "left-spot" },
    "officer-fifty": { start: 4620, hold: 69 }, // line 171
    // Sonic starts with 65 rings (his Ring Balance). On each fine's frame he pays 32 and drops a
    // burst of rings from where he stands; they bounce and despawn after four seconds.
    "sonic-hands-rings": { at: FIRST_FINE }, // line 173
    "sonic-pays-first-fine": { at: FIRST_FINE, amount: 32 },
    // Just after the first payment, one short pass of Robotnik's Tinkering. It shows his back with
    // his hands busy, which doesn't read as pocketing in the wide shot, so it stands in.
    "robotnik-pockets": {
      start: FIRST_FINE + 6,
      hold: 24,
      cycle: "tinkering",
      standIn:
        "Robotnik pockets the rings. Tinkering stands in; needs a small front-facing pocketing pose (hand to coat pocket), or rings moving into his hand.",
      standInHold: 24,
    }, // line 173
    // "Come here little one-" is called after Rocky: Robotnik turns toward where he fled.
    "robotnik-turns-to-rocky": { at: 4785, toward: "stage-right" },
    "officer-turns-to-robotnik-come-here": { at: 4785, toward: "right-spot" },
    "robotnik-come-here": { start: 4785, hold: 69 }, // line 177
    "officer-turns-to-sonic-good-luck": { at: 4914, toward: "left-spot" },
    "sonic-good-luck": { start: 4914, hold: 96 }, // line 183
    "officer-another-fifty": { start: 5016, hold: 78 }, // line 187
    "sonic-drops-second-fine": { at: SECOND_FINE },
    "sonic-pays-second-fine": { at: SECOND_FINE, amount: 32 },
    "mario-enters": {
      from: "stage-left",
      to: "mario-stop",
      start: 5100,
      arrive: 5148,
      cycle: "walk",
      arrivalFacing: "right",
    }, // line 189
    "mario-its-a-me": { start: 5154, hold: 51 }, // line 193
    // As Mario finishes his line, Sonic sinks into his Crouch in dismay and holds it low, then
    // returns to his animated Idle before the officer speaks.
    "sonic-face-palms": { start: 5199, hold: 36, cycle: "crouch" }, // line 195
    "officer-pipe-diving": { start: 5241, hold: 78 }, // line 199
    // On "Come here…" the officer strides left from his mark, past Sonic without stopping, to the
    // baton mark beside Mario, and faces him before the first swing.
    "officer-walks-to-mario": {
      from: "officer-stop",
      to: "baton-mark",
      start: 5253,
      arrive: 5307,
      cycle: "walk",
      arrivalFacing: "left",
    },
    // Two Baton Smacks. Each swing's contact is its fifth frame (16 ticks, about 7 frames in),
    // where stars burst from Mario's head: he reels upright from the first and falls flat after
    // the second, then stays down.
    "officer-smacks-mario": { start: FIRST_SWING, hold: 20, cycle: "baton-smack" }, // line 201
    // Mario's reactions need his supplied sheet, and the stars the Paper Mario extras too; a
    // checkout without them captions each beat instead.
    "mario-struck": hitArtwork(
      { at: FIRST_SWING + CONTACT },
      pendingAt(FIRST_SWING + CONTACT, 12, "Mario or impact-stars artwork unavailable."),
    ),
    "mario-hurt": marioArtwork(
      { start: FIRST_SWING + CONTACT, hold: 20, cycle: "hurt" },
      pendingAt(FIRST_SWING + CONTACT, 20, "Mario artwork unavailable."),
    ),
    "officer-beats-mario": { start: SECOND_SWING, hold: 20, cycle: "baton-smack" },
    "mario-struck-again": hitArtwork(
      { at: SECOND_SWING + CONTACT },
      pendingAt(SECOND_SWING + CONTACT, 12, "Mario or impact-stars artwork unavailable."),
    ),
    "mario-falls": marioArtwork(
      { start: SECOND_SWING + CONTACT, hold: 16, cycle: "fall-over" },
      pendingAt(SECOND_SWING + CONTACT, 16, "Mario artwork unavailable."),
    ),
    "mario-stays-down": marioArtwork(
      { at: SECOND_SWING + CONTACT + 15 },
      pendingAt(SECOND_SWING + CONTACT + 15, 24, "Mario artwork unavailable."),
    ),
  },
};
