# Automatic melody archive

Store a separate local project when a script opens, updates or renders an arrangement, or an unsaved arrangement starts playback. Keep notes and audio regions with their instrument and sample references. Give each take a fresh project ID and an Eastern timestamp. Leave the active project and its save status alone.

Skip empty graphs and repeated playback of the same profile revision. Use the existing library publication path after local storage succeeds. A copy uses the Studio library for media. It does not export MIDI or render a WAV.

Verify that an empty graph writes nothing and two edits to one note produce different project folders whose project files reopen with the original pitches. In Studio, play an unsaved arrangement twice, change a note, play again and reopen both takes from Projects.
