# Browser playback priming

Play can raise the startup depth after the producer parks at the normal target. While waiting for the higher depth, the worklet leaves the read cursor unchanged. Retry a single producer wake on each silent pull at a parkable depth so a race with wait registration costs at most another pull before the next notification.

Test both ends of the normal parking range (29 and 32 blocks). Raise the reserve with the writer waiting, confirm silence and an intact queue, refill to 64 and verify the original stereo prefix plays without a gap.
