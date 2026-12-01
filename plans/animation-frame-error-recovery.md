# Animation frame error recovery

An exception exits the frame callback before it clears its dispatch queue. The next frame appends to that queue and can run the same failed one-shot work again.

Clear the dispatch queue when a frame exits, including when a callback throws. Keep the normal browser error reporting path and the next frame schedule.

The regression test throws from a one-shot callback and checks that the next frame runs newly queued work without replaying the failed callback.
