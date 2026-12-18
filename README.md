# CueRecover

An offline browser prototype for a small venue restoring prerecorded captions after a clock reconnect. It fits a timing offset and clock-rate drift, flags a uniquely inconsistent timing mark, and lets the operator compare every cue before exporting WebVTT.

## Try it on Windows
Extract the source folder. Double-click `index.html` (keep `core.js` and `ui.js` beside it) or the single-file `CueRecover.html`. Use a current Edge, Chrome or Firefox. No server, sign-in, installation, network or third-party packages.

The fictional sample opens with **6 cues aligned**, a **101.000%** clock rate, and **anchor 3 excluded** (3,300 ms late). The first cue moves from 00:00:12.000 to 00:00:14.120. Change anchor 3's observed time to 00:01:12.700 and align again: all anchors agree. Download the corrected VTT only after review.

## Algorithm and guardrails
Fit show time = rate × source time + offset by least squares with 120 ms anchor tolerance and 0.97–1.03 allowed rate. If all marks disagree, test each one-mark exclusion. Only accept a unique fitting exclusion, never assume one when several fit. Accept 4–16 marks with increasing observed time after exclusion, minimum trusted span 10 seconds, and anchors before and after all cues. After millisecond rounding, all original distinct cue boundaries must remain strictly ordered. Changes invalidate the previous export.

This prototype does not control a live display, synchronize audio, estimate nonlinear drift, support clock jumps, or make accessibility/compliance assurances. Plain-text WebVTT with optional cue IDs only; unsupported tags/settings/metadata produce an error rather than being silently removed. A consistent but incorrectly entered clock can still yield the wrong result, so manually check the output.

## Tests
Optional Node.js 18+ tests: `node --test test.cjs`. No Node or Python package dependencies. Tests cover known drift/outlier, all valid marks, ambiguous and impossible fits, malformed/duplicate input, extrapolation, unsupported metadata, text/ID round-trip, and millisecond boundary collapse.

AI-assisted portfolio prototype. All caption lines and timing marks are fictional.
