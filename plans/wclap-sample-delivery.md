# WCLAP sample delivery

Store a delivery generation for each sample slot. A reference to the loaded plugin could keep its WASM memory alive after a failed or cancelled reload. Skip scanning the map on steady audio and MIDI callbacks once all samples have been delivered.

Recheck unresolved samples on subsequent blocks. Mark delivery pending on slot changes and on each successful plugin load. Exercise Radar with a missing resolver, a sample that becomes available later, 32 steady callbacks without map iteration, a replacement and a reload.
