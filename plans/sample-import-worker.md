# Background WAV decoding

Send RIFF/WAVE imports to the installed sample-effects worker. Keep the original bytes for the existing browser decoder if the worker rejects the format. Avoid an unnecessary worker attempt for unrelated formats. Check worker and client type compatibility, PCM imports, unsupported codecs and fallback.
