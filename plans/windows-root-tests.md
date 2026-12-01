# Root tests on Windows

The Rust test script calls Cargo directly so npm can run it with the default Windows shell. Cargo and Git's Unix tools must be on PATH for the root command, which also builds the WebAssembly dependencies. When LLVM is installed outside bindgen's search paths, set `LIBCLANG_PATH` to the directory containing the library.

Nano and Playfield Sample both expose the same unqualified WebAssembly entry points. Their native parity tests link both crates into one executable. Apply the unmangled names only to WebAssembly builds so the native linker can distinguish the functions by crate. Apply the same constraint to the engine's `bind` entry point so it can coexist with Windows Sockets in native tests.

Run `npm test` from the repository root. Check that the Rust slot parity and sixteen-bit tests link and pass, the WebAssembly dependencies build, and both Studio test tasks report success.

The root run includes the DAWproject library suite, which uses system `xmllint`. The guitar parity and generated-schema tests normalize checkout line endings before comparing their full contents.

The WebAssembly tests use up to four forked workers and a 20-second default timeout. Forks keep engine test messages isolated between worker processes. The Hit render checks for audible output from the checked-in fixture. Set `OPENDAW_HIT_WAV` to a destination path to also write a WAV. The two longer Matchering cases have explicit 20-second limits.
