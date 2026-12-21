# PCM preparation for live float readers

Script and WCLAP bridges require planar float samples. Their dynamic sample collections share the same engine binding and repoint observer. The first live read previously reserved an entire float copy and could grow WASM memory while other devices held views.

Mark float demand at collection binding or repoint. Reserve uninitialized float capacity once the sample is ready as 16-bit PCM, or immediately at binding if already resident. Keep copying lazy and use the existing per-block conversion budget. Ordinary native sample pointers and unreferenced library samples keep only PCM storage. Float-native files do not need a second buffer. Stream promotion follows its separate protocol.

A failed reservation stays pending during live reads until the next binding or an offline retry. Unmarked callers of the raw host API retain the original lazy fallback. A bound float reader reserves capacity even when muted, and a detached reader does not return capacity until the sample slot is freed. This avoids moving a published float buffer. These changes remove first-read growth for declared live float consumers, without claiming that all render code is allocation-free.

Acceptance covers early and late binding, no conversion before first demand, stable float pointer through conversion, per-block limits, stale handles after slot reuse, an unmarked caller, failed preparation and immediate offline conversion. Run the engine library tests serially because several tests share engine state.
