# Jackdaw warm reloads

The historical 2,809 ms navigation spent 2,629 ms waiting for headers. Server logs showed
392 responses in two seconds around snapshot installation. The logs cannot isolate the
entire wait. A later local baseline reproduced contention mostly before module execution,
even with fast headers. The navigation worker and module preload had changed since the incident.

Start background installation 1.5 seconds after Studio is ready, with a load-based fallback
for stalled boots. Leave two of six HTTP/1.1 connections available by requesting at most
four snapshot files per batch. Under the existing lock, reuse completed immutable paths
and save index.html last so a partial install cannot advance either pointer.

## Local Docker checks

Use three fresh browser contexts per version. Reload 200 ms after the first manifest
response, then immediately after Studio signals ready. Measure navigation to Studio ready
in milliseconds. These are small samples on a shared host.

| Reload | Before | After |
| --- | --- | --- |
| During install | 921, 2226, 2401 | 518, 837, 704 |
| Immediate repeat | 299, 613, 894 | 324, 366, 476 |
| After confirmed install | — | 391, 347, 399 |
| Next warm reload | — | 156, 235, 242 |

The initial browser wait did not reliably prove cache completion. For the final runs,
poll the current pointer explicitly and compare it with the running release. All three
matched. Installation finished 3.7–4.6 seconds after the repeat reload. Disconnect the
last context and reload through the worker (156 ms). The separate green-to-blue switch
reached ready in 748 ms, with the old offline pointer still present at the last sample.

Run OfflineStudio.test.ts in the disposable tests service. Interrupt a batch, verify
the previous release remains usable, retry without fetching completed batches and
check publication order and pointer repair.
