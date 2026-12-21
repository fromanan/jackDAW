use cpal::traits::{DeviceTrait, HostTrait};
use crossbeam_queue::ArrayQueue;
use jackdaw_native_audio::{host, start, Block, Result, Stats, FRAMES};
use serde_json::json;
use std::{
    net::{TcpListener, TcpStream},
    sync::{
        atomic::{AtomicU64, Ordering::Relaxed},
        Arc,
    },
    time::{Duration, Instant},
};
use tungstenite::{
    accept_hdr_with_config,
    handshake::server::{ErrorResponse, Request, Response},
    protocol::WebSocketConfig,
    Message, WebSocket,
};

fn authorize(
    request: &Request,
    response: Response,
) -> std::result::Result<Response, ErrorResponse> {
    let headers = request.headers();
    let origin = headers.get("origin").and_then(|value| value.to_str().ok());
    if matches!(
        origin,
        Some("http://localhost:8082" | "http://127.0.0.1:8082")
    ) && headers
        .get("host")
        .is_some_and(|value| value == "127.0.0.1:8792")
        && request
            .uri()
            .path_and_query()
            .is_some_and(|path| path == "/jackdaw/v1")
    {
        return Ok(response);
    }
    let mut denied = ErrorResponse::new(None);
    *denied.status_mut() = tungstenite::http::StatusCode::FORBIDDEN;
    Err(denied)
}

#[derive(Default)]
struct Meter {
    gaps: AtomicU64,
    silent: AtomicU64,
    played: AtomicU64,
    active: AtomicU64,
    dwell: AtomicU64,
    peak: AtomicU64,
}
struct Reader {
    queue: Arc<ArrayQueue<(Instant, Block)>>,
    meter: Arc<Meter>,
    threshold: usize,
    primed: bool,
    started: bool,
}
impl Reader {
    fn pull(&mut self, block: &mut Block) {
        if !self.primed && self.queue.len() >= self.threshold {
            self.primed = true;
            self.started = true;
        }
        if self.primed {
            if let Some((arrival, pcm)) = self.queue.pop() {
                *block = pcm;
                self.meter.played.fetch_add(1, Relaxed);
                self.meter
                    .dwell
                    .fetch_add(arrival.elapsed().as_micros() as u64, Relaxed);
                let peak = pcm
                    .iter()
                    .fold(0.0f32, |level, value| level.max(value.abs()));
                if peak > 1e-7 {
                    self.meter.active.fetch_add(1, Relaxed);
                }
                self.meter.peak.fetch_max((peak * 1e6) as u64, Relaxed);
                return;
            }
            self.primed = false;
            self.meter.gaps.fetch_add(1, Relaxed);
        }
        if self.started {
            self.meter.silent.fetch_add(FRAMES as u64, Relaxed);
        }
        block.fill(0.0);
    }
}

fn session(ws: &mut WebSocket<TcpStream>) -> Result<()> {
    let request = ws.read()?.into_text()?;
    let backend = match request.as_str() {
        "WASAPI" => "wasapi",
        "ASIO" => "asio",
        _ => return Err("Unknown audio backend".into()),
    };
    let host = host(backend)?;
    let mut devices = Vec::new();
    let mut labels = Vec::new();
    for device in host.output_devices()? {
        let Ok(config) = device.default_output_config() else {
            continue;
        };
        if config.channels() < 2 {
            continue;
        }
        let description = device.description()?;
        let label = description
            .extended()
            .iter()
            .find(|name| name.contains(description.name()))
            .map_or(description.name(), String::as_str);
        labels.push(json!({"label":format!("{} · {} · {} Hz",devices.len()+1,label,config.sample_rate()),"rate":config.sample_rate()}));
        devices.push(device);
    }
    ws.send(Message::text(
        json!({"type":"devices","devices":labels}).to_string(),
    ))?;
    ws.get_ref()
        .set_read_timeout(Some(Duration::from_secs(120)))?;
    let options: Vec<u32> = serde_json::from_str(ws.read()?.to_text()?)?;
    let [index, rate, ms] = options[..] else {
        return Err("Invalid output options".into());
    };
    if !matches!(ms, 8 | 20 | 40) || !(8000..=192000).contains(&rate) {
        return Err("Unsupported buffer or rate".into());
    }
    let device = devices.get(index as usize).ok_or("Unknown output")?;
    let stats = Arc::new(Stats::default());
    let meter = Arc::new(Meter::default());
    let threshold = (rate as usize * ms.max(16) as usize).div_ceil(1000 * FRAMES);
    let queue = Arc::new(ArrayQueue::new(
        threshold + (rate as usize * 30).div_ceil(1000 * FRAMES),
    ));
    let mut reader = Reader {
        queue: queue.clone(),
        meter: meter.clone(),
        threshold,
        primed: false,
        started: false,
    };
    let _stream = start(device, rate, rate * ms / 1000, stats.clone(), move |out| {
        reader.pull(out)
    })?;
    ws.get_ref()
        .set_read_timeout(Some(Duration::from_secs(5)))?;
    ws.send(Message::text(r#"{"type":"ready"}"#))?;
    let mut last = Instant::now();
    let mut dropped = 0u64;
    let mut previous = 0;
    loop {
        match ws.read()? {
            Message::Binary(bytes) if bytes.len() == FRAMES * 8 => {
                let mut block = [0.0; 256];
                for (sample, chunk) in block.iter_mut().zip(bytes.chunks_exact(4)) {
                    *sample = f32::from_le_bytes(chunk.try_into()?);
                    if !sample.is_finite() {
                        return Err("Invalid sample".into());
                    }
                }
                if queue.force_push((Instant::now(), block)).is_some() {
                    dropped += 1;
                }
            }
            Message::Close(_) => return Ok(()),
            Message::Ping(_) | Message::Pong(_) => continue,
            _ => return Err("Expected a stereo audio block".into()),
        }
        if last.elapsed() >= Duration::from_secs(1) {
            let callbacks = stats.callbacks.load(Relaxed);
            if callbacks == previous {
                return Err("Output device stopped".into());
            }
            previous = callbacks;
            let report = json!({"type":"stats","underruns":meter.gaps.load(Relaxed),"lostFrames":meter.silent.load(Relaxed),
                "driverErrors":stats.errors.load(Relaxed),"playbackUs":stats.playback_us.load(Relaxed),"timestamps":stats.timestamps.load(Relaxed),
                "overflows":dropped,"blocks":meter.played.load(Relaxed),"active":meter.active.load(Relaxed),"peak":meter.peak.load(Relaxed),
                "queueUs":meter.dwell.load(Relaxed),"late":stats.late.load(Relaxed),"intervals":stats.gaps.load(Relaxed),
                "callbacks":callbacks,"frames":stats.frames.load(Relaxed),"renderNs":stats.render_ns.load(Relaxed)});
            ws.send(Message::text(report.to_string()))?;
            last = Instant::now();
        }
    }
}

pub fn serve() -> Result<()> {
    let listener = TcpListener::bind(("127.0.0.1", 8792))?;
    for stream in listener.incoming() {
        let stream = stream?;
        stream.set_nodelay(true)?;
        stream.set_write_timeout(Some(Duration::from_secs(2)))?;
        stream.set_read_timeout(Some(Duration::from_secs(4)))?;
        let config = WebSocketConfig::default()
            .max_message_size(Some(1024))
            .max_frame_size(Some(1024));
        let mut ws = match accept_hdr_with_config(stream, authorize, Some(config)) {
            Ok(socket) => socket,
            Err(reason) => {
                eprintln!("Audio handshake rejected: {reason}");
                continue;
            }
        };
        if let Err(reason) = session(&mut ws) {
            eprintln!("Audio session ended: {reason}");
            let _ = ws.send(Message::text(
                json!({"type":"error","message":reason.to_string()}).to_string(),
            ));
        }
        let _ = ws.close(None);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rejects_other_origins() {
        for origin in [
            "http://localhost:8082",
            "http://localhost:8082.example.com",
            "null",
        ] {
            let req = Request::builder()
                .uri("/jackdaw/v1")
                .header("host", "127.0.0.1:8792")
                .header("origin", origin)
                .body(())
                .unwrap();
            assert_eq!(
                authorize(&req, Response::new(())).is_ok(),
                origin == "http://localhost:8082"
            );
        }
    }
    #[test]
    fn waits_then_recovers_after_a_gap() {
        let mut reader = Reader {
            queue: Arc::new(ArrayQueue::new(4)),
            meter: Arc::default(),
            threshold: 2,
            primed: false,
            started: false,
        };
        let mut out = [1.0; 256];
        for value in [0.25, 0.5] {
            reader.queue.force_push((Instant::now(), [value; 256]));
            reader.pull(&mut out);
        }
        assert_eq!(out[0], 0.25);
        reader.pull(&mut out);
        assert_eq!(out[0], 0.5);
        reader.pull(&mut out);
        reader.pull(&mut out);
        assert_eq!(out[0], 0.0);
        assert_eq!(reader.meter.gaps.load(Relaxed), 1);
        assert_eq!(reader.meter.silent.load(Relaxed), 256);
    }
}
