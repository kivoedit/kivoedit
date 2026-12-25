// Nine-skill theme tokens (server-only). Integrated 2026-12-25 from reviewed
// skill package: original palettes/motifs, reworked where review required.
export const SKILL_THEMES = {
  "headline": {
    "name": "Headline",
    "blurb": "A single assertion in human scale",
    "motif": "bracket score + diagonal rule",
    "palette": {
      "base": "#111F27",
      "ink": "#FFF8EA",
      "accent": "#FF895C",
      "depth": "#184650"
    },
    "fontFamily": "Oswald",
    "captionMaxWords": 3,
    "motion": {
      "enterMs": 167,
      "exitMs": 0,
      "ease": [
        0.2,
        0.8,
        0.22,
        1
      ],
      "chipStaggerMs": 167,
      "markDelayMs": 200,
      "holdMs": 1200,
      "whipMs": 200,
      "punchPercent": 106
    },
    "audio": {
      "integrated": -14,
      "truePeakMax": -1.5,
      "silenceMaxMs": 250,
      "breathMs": [
        120,
        180
      ],
      "duckDb": 10,
      "attackMs": 25,
      "releaseMs": 180,
      "hitDb": -17
    },
    "layoutRule": "Hero top-band, subject lower; one giant word per phrase, supporting diagram beat every 2-3 thoughts. Never stack three display words at once: max two text layers visible, third waits for cut."
  },
  "chrome": {
    "name": "Chrome",
    "blurb": "A mechanical explanation in brushed steel",
    "motif": "machined slash bars + frosted data plates",
    "palette": {
      "base": "#121824",
      "ink": "#EFF6FF",
      "accent": "#82E0FB",
      "depth": "#39475D"
    },
    "fontFamily": "Barlow Condensed",
    "captionMaxWords": 3,
    "motion": {
      "enterMs": 233,
      "exitMs": 0,
      "ease": [
        0.2,
        0.8,
        0.22,
        1
      ],
      "chipStaggerMs": 167,
      "markDelayMs": 200,
      "holdMs": 1200,
      "whipMs": 200,
      "punchPercent": 104
    },
    "audio": {
      "integrated": -14,
      "truePeakMax": -1.5,
      "silenceMaxMs": 250,
      "breathMs": [
        120,
        180
      ],
      "duckDb": 10,
      "attackMs": 25,
      "releaseMs": 180,
      "hitDb": -17
    },
    "layoutRule": "Metallic hero left-aligned, slash bars sweep on keyword, data plates right column. No dial/gauge motif. Chips max 3, never over torso/mic."
  },
  "notebook": {
    "name": "Notebook",
    "blurb": "A teaching board drawn as the story unfolds",
    "motif": "pencil paper board + evidence strip",
    "palette": {
      "base": "#F6F0DE",
      "ink": "#202B40",
      "accent": "#BA3F24",
      "depth": "#E4DEC9"
    },
    "fontFamily": "Space Grotesk",
    "captionMaxWords": 3,
    "motion": {
      "enterMs": 233,
      "exitMs": 0,
      "ease": [
        0.2,
        0.8,
        0.22,
        1
      ],
      "chipStaggerMs": 167,
      "markDelayMs": 200,
      "holdMs": 1200,
      "whipMs": 200,
      "punchPercent": 102
    },
    "audio": {
      "integrated": -14,
      "truePeakMax": -1.5,
      "silenceMaxMs": 250,
      "breathMs": [
        120,
        180
      ],
      "duckDb": 10,
      "attackMs": 25,
      "releaseMs": 180,
      "hitDb": -17
    },
    "layoutRule": "Paper board upper 55%, evidence strip fills lower third (photo card, stat, annotation). Bottom 35% must never be empty: diagram scales to fill, hand-drawn underline/circle lands 220ms after keyword."
  },
  "gilded": {
    "name": "Gilded",
    "blurb": "A reflective line set in luminous serif type",
    "motif": "filigree arch + gold serif italic",
    "palette": {
      "base": "#1A2020",
      "ink": "#FFF7E5",
      "accent": "#F4CA81",
      "depth": "#484535"
    },
    "fontFamily": "Playfair Display",
    "captionMaxWords": 3,
    "motion": {
      "enterMs": 267,
      "exitMs": 0,
      "ease": [
        0.2,
        0.8,
        0.22,
        1
      ],
      "chipStaggerMs": 167,
      "markDelayMs": 200,
      "holdMs": 1200,
      "whipMs": 200,
      "punchPercent": 103
    },
    "audio": {
      "integrated": -14,
      "truePeakMax": -1.5,
      "silenceMaxMs": 250,
      "breathMs": [
        120,
        180
      ],
      "duckDb": 10,
      "attackMs": 25,
      "releaseMs": 180,
      "hitDb": -17
    },
    "layoutRule": "Centred arch composition, quote builds word by word, karaoke captions. Ring/ornament beat must carry a number or name, never empty decoration."
  },
  "velvet": {
    "name": "Velvet",
    "blurb": "A personal reveal inside a softly lit studio",
    "motif": "opal plum studio + arch window light + bronze rule",
    "palette": {
      "base": "#20102A",
      "ink": "#FFF1EE",
      "accent": "#FFACAB",
      "depth": "#622648"
    },
    "fontFamily": "Manrope",
    "captionMaxWords": 3,
    "motion": {
      "enterMs": 233,
      "exitMs": 0,
      "ease": [
        0.2,
        0.8,
        0.22,
        1
      ],
      "chipStaggerMs": 167,
      "markDelayMs": 200,
      "holdMs": 1200,
      "whipMs": 200,
      "punchPercent": 105
    },
    "audio": {
      "integrated": -14,
      "truePeakMax": -1.5,
      "silenceMaxMs": 250,
      "breathMs": [
        120,
        180
      ],
      "duckDb": 10,
      "attackMs": 25,
      "releaseMs": 180,
      "hitDb": -17
    },
    "layoutRule": "Distinct identity: deep plum studio, arched window glow behind subject, bronze hairline, serif-italic accent word, frosted glass cards bottom. Hero never generic sans: display serif with letterspaced lead-in."
  },
  "poster": {
    "name": "Poster",
    "blurb": "A full-bleed print for every turn of thought",
    "motif": "red disc + halftone + duotone cutout",
    "palette": {
      "base": "#F4DDA9",
      "ink": "#172D3B",
      "accent": "#BD3522",
      "depth": "#E7C589"
    },
    "fontFamily": "Bebas Neue",
    "captionMaxWords": 3,
    "motion": {
      "enterMs": 133,
      "exitMs": 0,
      "ease": [
        0.2,
        0.8,
        0.22,
        1
      ],
      "chipStaggerMs": 167,
      "markDelayMs": 200,
      "holdMs": 1200,
      "whipMs": 200,
      "punchPercent": 105
    },
    "audio": {
      "integrated": -14,
      "truePeakMax": -1.5,
      "silenceMaxMs": 250,
      "breathMs": [
        120,
        180
      ],
      "duckDb": 10,
      "attackMs": 25,
      "releaseMs": 180,
      "hitDb": -17
    },
    "layoutRule": "Poster composition changes per phrase: disc position, duotone subject, vertical type rail. Strongest identity, keep bold. Subject present in every poster frame."
  },
  "pulse": {
    "name": "Pulse",
    "blurb": "A quick emphatic line that lands on the beat",
    "motif": "electric echo rings + waveform bars + hard slam",
    "palette": {
      "base": "#100D22",
      "ink": "#FFF7FF",
      "accent": "#D3A4FF",
      "depth": "#392365"
    },
    "fontFamily": "Barlow Condensed",
    "captionMaxWords": 3,
    "motion": {
      "enterMs": 133,
      "exitMs": 0,
      "ease": [
        0.2,
        0.8,
        0.22,
        1
      ],
      "chipStaggerMs": 167,
      "markDelayMs": 200,
      "holdMs": 1200,
      "whipMs": 200,
      "punchPercent": 106
    },
    "audio": {
      "integrated": -14,
      "truePeakMax": -1.5,
      "silenceMaxMs": 250,
      "breathMs": [
        120,
        180
      ],
      "duckDb": 10,
      "attackMs": 25,
      "releaseMs": 180,
      "hitDb": -17
    },
    "layoutRule": "Distinct identity: hero slams with echo copies decaying in 150ms, waveform bars pulse on voice energy, single electric accent. No soft lavender glow, no crossfade."
  },
  "glass": {
    "name": "Glass",
    "blurb": "A process made clear through layered translucent controls",
    "motif": "prism arcs + frosted glass cards",
    "palette": {
      "base": "#08252D",
      "ink": "#F5FFFC",
      "accent": "#7BF3D3",
      "depth": "#115867"
    },
    "fontFamily": "Dm Sans",
    "captionMaxWords": 3,
    "motion": {
      "enterMs": 233,
      "exitMs": 0,
      "ease": [
        0.2,
        0.8,
        0.22,
        1
      ],
      "chipStaggerMs": 167,
      "markDelayMs": 200,
      "holdMs": 1200,
      "whipMs": 200,
      "punchPercent": 104
    },
    "audio": {
      "integrated": -14,
      "truePeakMax": -1.5,
      "silenceMaxMs": 250,
      "breathMs": [
        120,
        180
      ],
      "duckDb": 10,
      "attackMs": 25,
      "releaseMs": 180,
      "hitDb": -17
    },
    "layoutRule": "Concentric prism arcs (not a ribbon) behind subject, frosted cards corner-parked, teal accent. Cards carry data, never empty."
  },
  "archive": {
    "name": "Archive",
    "blurb": "A narrated field study built from evidence",
    "motif": "engraving plate + evidence ledger",
    "palette": {
      "base": "#EDE8D8",
      "ink": "#183334",
      "accent": "#9B4229",
      "depth": "#D8D4BE"
    },
    "fontFamily": "Fraunces",
    "captionMaxWords": 3,
    "motion": {
      "enterMs": 267,
      "exitMs": 0,
      "ease": [
        0.2,
        0.8,
        0.22,
        1
      ],
      "chipStaggerMs": 167,
      "markDelayMs": 200,
      "holdMs": 1200,
      "whipMs": 200,
      "punchPercent": 103
    },
    "audio": {
      "integrated": -14,
      "truePeakMax": -1.5,
      "silenceMaxMs": 250,
      "breathMs": [
        120,
        180
      ],
      "duckDb": 10,
      "attackMs": 25,
      "releaseMs": 180,
      "hitDb": -17
    },
    "layoutRule": "Cream drafting stock, engraved object study upper, evidence ledger fills lower half (date, source, stat rows). Narration-led: label after object appears, slow scale change, never empty lower frame."
  }
} as const;
export type SkillId = keyof typeof SKILL_THEMES;
