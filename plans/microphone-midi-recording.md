# Microphone MIDI recording

Instrument tracks can select **Microphone** under **Capture MIDI**. Recording opens the browser's default microphone and detects a single fundamental pitch locally. Stable pitches trigger the armed instrument and are written by the existing MIDI recorder into editable note regions. Note velocities are fixed, and pitch is rounded to the nearest semitone. The microphone closes when recording ends or the track is disarmed.

## Acceptance

1. Open an instrument track's context menu and select **Capture MIDI → Microphone**. Start recording and grant microphone access.
2. Hum three distinct pitches with a pause between two of them. Stop and check the piano roll for the pitches, note lengths, and pause. Play the region back through the instrument.
3. Repeat with count-in, a looping take, and a sustained final note. Check take placement and listen for any instrument note left sounding after stop.
4. Deny microphone permission and confirm recording can be retried. Switch back to a MIDI device and verify normal keyboard recording.
