# Playback reserve drain

After a build ends, a full 256-block reserve can drain to 32 blocks without needing a refill. Suppress the 56 aligned notifications during that interval. Keep the four-block cadence once refill is useful and keep startup and discard notifications independent.

Park a real waiter and check the notification count both when the reserve drains completely to the normal target and when it expands again midway. The next aligned release below target must wake the writer.
