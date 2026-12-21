# Cancelled plugin loads

Keep the compiled module paired with its original bundle. Check the generation after compilation and after asynchronous boot so a released or replaced handle cannot allocate a new instance after cancellation or modify the replacement's MIDI cache.

Release the last handle before compilation completes. Verify zero instantiations and a successful reload with one instantiation.
