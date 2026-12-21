# Analysis recovery during pressure changes

Keep tracking normal queue recovery even while heap pressure or a larger reserve controls optional analysis. A pressure change at low depth must not immediately restore analysis. Clear recovery on inactivity and on refill to 24 blocks.

Exercise both overrides from 24 blocks to eight and back through 16. Verify that leaving the override during recovery keeps analysis reduced until refill, that inactivity resets recovery and that the ordinary target stays at 32.
