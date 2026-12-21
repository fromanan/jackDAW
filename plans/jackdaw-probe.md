# Jackdaw health check

Docker used the numeric automation host for the periodic GET. That routes
the check through Vite's development HTML transforms. Connect to the same
loopback address with the localhost Host header so the proxy and Vite serve
the prepared Studio page. Replace the shell with curl and bypass proxy and
curl configuration. Keep the full body transfer, failure status handling,
port override, cadence, timeouts, retry count and initial grace period.

Test the image's exact health command in the disposable test service against
a loopback fixture. Verify GET, path and host. Require success on HTTP 200
and failure on 404, 503, early EOF, a stalled response and connection refusal.
Compare CPU consumed by identical curl loops on both hosts. Separately
sample the live cgroup and match Docker health history to the sample times.
Check for concurrent navigations and release handoffs before interpreting
the results. Docker still launches a process on every interval, so include
an empty exec control and report the residual cost.
