# Home and End playhead shortcuts

Home and End seek to the timeline boundaries. Saved shortcut settings can bind a transport action to either key, and the shortcut manager previously let the later registration win.

Give both timeline boundary actions precedence within the global shortcut context. Keep the existing seek command so a stopped transport stays stopped and a running transport keeps running.

To check the behavior, open a project and press Home and End while stopped. The playhead should move to the start and end without starting playback. Repeat with a previously saved Play binding on either key, then check that Space still toggles playback with the default bindings.
