# Pulse

Double-click **Start Pulse.command** on macOS, or run `python3 -m http.server 8123 --bind 127.0.0.1` here and open [Pulse](http://127.0.0.1:8123/) in Chrome. The app uses static files with local fonts and icons. No installation, account or network connection is needed once the files are on your machine.

## Play Cold Signal

1. Press **Space**. Solo the kick and Acid Bass with **S** on those tracks. Bring Ghost Lead and Sheet Thunder into the solo group to hear how they fit. Clear the solos when done.
2. Click a track name to select and hear it. Click a library sound to preview. **+** replaces the selected sound across patterns. Use **Add track** first for a new layer.
3. Click steps or drag across a row. Right-click for pitch and velocity. C4 stands for the original recording at normal speed. Changing pitch also changes playback duration.
4. **Pads** supports multiple fingers. On a computer, use A S D F G H J K for tracks 1–8. **Keys** maps A W S E D F T G Y H U J K to a chromatic octave. **R** toggles loop recording, quantized to the nearest sixteenth. **Space** pauses or resumes. Stop rewinds.
5. Tap a slider at the level you want or drag the horizontal marker up or down. Try adding Drive to Acid Bass and lowering its filter. For a new instrument, select **Synth** beside the sound count, preview the oscillator pair, then add to **Mine**. Attack and decay are milliseconds, detune is cents, and cutoff is Hz.
6. Patterns A–D share sounds and mixer settings. Use **•••** to copy a pattern, clear a lane, or remove a track. Use Cmd/Ctrl+Z to undo and Shift+Cmd/Ctrl+Z to redo.

## Audio and storage

- Drop files onto the app, import a folder, or record a microphone take. Use short browser-decodable clips. Imported sounds are copied into browser storage, and decoded into memory at startup. Folder changes are not synchronized. Headphones help keep playback out of the microphone.
- The last project autosaves for this browser and address. Save a portable **.pulse** file from the project menu before clearing browser data or moving devices. It includes sounds assigned to tracks. Unused imports and favorites stay in the browser.
- **Export** renders the current pattern as a stereo 44.1 kHz, 16-bit WAV. It warms up effects before capturing 1, 4 or 8 repeats. Muted tracks are excluded and solo is respected.
- **MIDI** requests browser permission. In Pads, note 36 triggers track 1. In other views, 60 plays the selected sample at its original pitch. Notes play as one-shots. Browser support varies. Use localhost or HTTPS for microphone and MIDI.
- Touch controls operate the browser running the app. There is no remote phone-to-desktop link. Keep the tab active while playing.

Built-in sounds are synthesized locally in audio.js. Inter, IBM Plex Mono and Lucide license files are in assets/.

## Playing on an iPad

On a trusted home network, double-click **Start Pulse for iPad.command** on the Mac. Leave Terminal open and enter the printed URL in Safari on the same network. Other devices on that network can load the app while the launcher runs. It serves only app files. Each browser has separate projects and samples. Transfer a saved .pulse file to move a project. Microphone and MIDI access may be unavailable over plain HTTP. Close Terminal to stop serving.
