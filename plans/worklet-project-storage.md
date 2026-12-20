# Audio worklet startup

Project serialization reaches both audio bundles through shared adapters. MessagePack initializes browser text codecs before any processor can register. Keep the real codec in Studio and the offline worker. In the two real-time builds, reject accidental storage calls without initializing the codec.

Build both bundles and evaluate them without browser text codecs. Assert registration of the meter, recorder and WASM engine. Open a blank project on the Docker origin and check for audio startup errors. Check existing saves separately in the browser profile that owns them.
