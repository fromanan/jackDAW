# Live stream array writes

When the receiver has no subscriber for an array, it skips the payload after reading its length. Skip the matching sample writes in the broadcaster. Keep the callbacks and headers, and advance by the current array byte length so following fields stay aligned.

Verify float, integer and byte payloads with write spies. Subscribe between flush and dispatch and verify the trailing scalar arrives immediately while the arrays first arrive with fresh values on the next flush.
