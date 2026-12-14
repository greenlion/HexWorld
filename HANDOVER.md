# Afterlight handover

Afterlight is a turn-based game on the fictional planet Orra. The `afterlight`
branch includes both a standalone game and a HexEarth menu entry. HexEarth
still opens in its usual 3D terrain view. The last local and public deployments
included the travel fix and predate Afterlight.

## Run a match

Open [the standalone game](outputs/Afterlight.html) offline. To test the
integration, open [the viewer](rim/dist/index.html) and choose **Afterlight**
or append `?game=afterlight` to a URL serving this build. The standalone
**HexEarth** link expects `South-Rim-LOD-Fixed.html` in the same folder.

Drag the globe to rotate it. The 2D map shows all twelve districts at once.
Both views share the same selection and game state. The district menu also
works with a keyboard. Reloading or leaving the page discards the match.

| Side | Districts |
| --- | --- |
| Aurora (player) | Luma, Vey, Moss, Cira, Soln, Avra |
| Ember (computer) | Eon, Rill, Opal, Nox, Thal, Iri |

Each district starts with six population pips. Each pip represents one
million fictional people. Place one ship, submarine, bomber and silo in
four different teal districts. The computer randomly places its four pieces
in the orange districts. All four types have the same effect. A white dot
indicates a shield that absorbs one impact.

Each round the computer announces two districts and secretly selects one
of them at random. Guard a friendly district or contest a rival district.
The choices resolve simultaneously. A correct guard cancels the incoming
impact and counts toward a ceasefire. An unshielded impact removes one pip.

Three correct guards end the match in a ceasefire. Otherwise, after eight
rounds the side with fewer megadeaths wins. Equal losses produce a draw.
The score is a board-game counter. The game uses no real-world geography,
terrain edits, physical damage calculations or Nuke_Simulator integration.

## Development and verification

- [Rules](work/afterlight-rules.js) owns match state, scoring and computer
  choices. Pass a deterministic random function to `match` for tests.
- [Layout](work/afterlight.html) contains the controls and responsive styles.
  [Rendering and input](work/afterlight.js) draws both projections on a 2D
  canvas and handles pointer and menu selection.
- [Build script](work/build.py) embeds the game in a shadow root for the
  viewer and also generates the standalone page. Edit the sources and
  regenerate the outputs. Preserve the South Rim template.

Run from the repository root.

```sh
python3 work/build.py
node work/afterlight-test.cjs
node work/test-lod.cjs
node work/region-test.cjs
```

The rules test covers placement, computer turns, shields, scoring and
ceasefire. For browser verification, play through eight rounds, restart,
switch projections, and check the district menu on a narrow screen. Check
that returning to HexEarth still opens the terrain viewer. See
[HANDOFF.md](HANDOFF.md) for the wider project history.
