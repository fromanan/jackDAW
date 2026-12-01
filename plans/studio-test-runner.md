# Studio test runner

Studio App uses forked workers and Studio Core uses threaded workers. Both let up to four workers run at once, omit routine test logs, and allow 20 seconds for ordinary tests. Tests with explicit time limits retain those limits. Where Node supports the flag, the workers disable Node's experimental Web Storage so Node tests run without browser storage and jsdom tests use jsdom's storage.

DAWproject tests validate exports against the checked-in XSD files with the WebAssembly build of xmllint, installed as a Studio Core development dependency.

After installing the workspace dependencies, run both suites with the standard npm scripts:

```sh
npm test -w @opendaw/app-studio -w @opendaw/studio-core
```

Check that both suites exit successfully, the two previously timed-out tests pass, and the DAWproject schema checks run without a system xmllint installation.
