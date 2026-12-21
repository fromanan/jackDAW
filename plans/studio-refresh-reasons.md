# Explain development refreshes

The revision endpoint keeps the latest full-refresh reason for each changed file. Studio shows only files newer than the page baseline, grouped by why they require a restart. A server generation change has no previous file history. The dialog explains that limitation explicitly.

Change a header style and a shared service, then check that the prompt lists only the service. Remove a loaded file and check its relative path and removal reason. Restart Vite and check that Studio describes the new server generation. Long lists should scroll without hiding either button.
