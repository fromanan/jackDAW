# Offline render pages

Reuse one render quantum and keep decoded output in 16,384-frame pages per channel until final assembly. A 30-second stereo render at 48 kHz retains 176 page buffers instead of 22,500 separate quantum copies. Assembly still needs the contiguous result. Release each channel's pages as soon as it is assembled. Reserve at most one unused page suffix per channel. Cache WASM views with the same pointer, size and memory checks as live rendering. Stop threshold detection on the first audible sample.

Count accepted frames per render so a later render cannot inherit the previous limit. Trim delay first, cap the final quantum before checking silence and fade the actual retained output. Check exact output after a 37-frame prefix trim across four channels, page boundaries and a short final page. Exercise zero frames, split steps, stems, silence and fade behavior.

A local Node 25.6.1 benchmark filled 11,250 stereo blocks of 128 samples with the block index plus channel index. Compare allocating and slicing channels then joining each subarray with reusing the block, appending to RenderPages and finishing. Check every output sample after timing. Five alternating runs after one warmup gave medians of 136.96 ms and 29.97 ms respectively. Ranges were 116 to 354 ms and 19 to 104 ms on a shared host. This excludes DSP, file encoding and UI time.
