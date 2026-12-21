use crate::plugin_host::{self, Control, Metrics};
use cpal::traits::{DeviceTrait, HostTrait};
use jackdaw_native_audio::{host, start, Result, Stats};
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
            .is_some_and(|path| path == "/jackdaw/v3")
    {
        return Ok(response);
    }
    let mut denied = ErrorResponse::new(None);
    *denied.status_mut() = tungstenite::http::StatusCode::FORBIDDEN;
    Err(denied)
}

fn session(ws: &mut WebSocket<TcpStream>, mute: bool) -> Result<()> {
    let request = ws.read()?.into_text()?;
    let backend = match request.as_str() {
        "WASAPI" | "WASAPI Exclusive" => "wasapi",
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
    ws.get_ref()
        .set_read_timeout(Some(Duration::from_secs(12)))?;
    let mut packets = Vec::new();
    let mut total = 0;
    loop {
        match ws.read()? {
            Message::Binary(bytes) if packets.len() < 4096 => {
                total += bytes.len();
                if total > 256 * 1024 * 1024 {
                    return Err("Project exceeds 256 MiB".into());
                }
                packets.push(bytes.to_vec());
            }
            Message::Text(text) if text == "start" && !packets.is_empty() => break,
            _ => return Err("Invalid native project upload".into()),
        }
    }
    let metrics = Arc::new(Metrics::default());
    let (mut player, commands) =
        plugin_host::spawn(rate, ms, packets, metrics.clone(), stats.clone())?;
    let meters = Arc::new([const { AtomicU64::new(0) }; 4]);
    let meter = meters.clone();
    let render = move |out: &mut jackdaw_native_audio::Block| {
        if let Some((position, tempo, playing)) = player.pull(out) {
            meter[0].store(position.to_bits(), Relaxed);
            meter[1].store(playing as u64, Relaxed);
            meter[2].store(tempo.to_bits() as u64, Relaxed);
            if out.iter().any(|value| value.abs() > 1e-7) {
                meter[3].fetch_add(1, Relaxed);
            }
        }
        if mute {
            out.fill(0.0)
        }
    };
    let _stream: Box<dyn std::any::Any> = if request == "WASAPI Exclusive" {
        #[cfg(windows)]
        {
            Box::new(jackdaw_native_audio::exclusive::start(
                device.id()?.1,
                rate,
                ms,
                stats.clone(),
                render,
            )?)
        }
        #[cfg(not(windows))]
        {
            return Err("WASAPI Exclusive requires Windows".into());
        }
    } else {
        Box::new(start(
            device,
            rate,
            rate * ms / 1000,
            stats.clone(),
            render,
        )?)
    };
    ws.send(Message::text(r#"{"type":"ready"}"#))?;
    let mut last = Instant::now();
    let mut previous = 0;
    loop {
        match ws.read()? {
            Message::Text(text) if text == "poll" => {}
            Message::Binary(bytes) => {
                total += bytes.len();
                if total > 512 * 1024 * 1024 {
                    return Err("Native session transfer limit exceeded".into());
                }
                commands
                    .try_send(Control::Data(bytes.to_vec()))
                    .map_err(|_| "Edit queue busy")?;
                continue;
            }
            Message::Text(text) if text.len() <= 128 => {
                let (action, position): (u8, f64) = serde_json::from_str(text.as_str())?;
                if action > 3 || !position.is_finite() || position.abs() > 1e12 {
                    return Err("Invalid transport".into());
                }
                commands
                    .try_send(Control::Transport(action, position))
                    .map_err(|_| "Transport overflow")?;
                continue;
            }
            Message::Close(_) => return Ok(()),
            _ => return Err("Expected transport command".into()),
        }
        let callbacks = stats.callbacks.load(Relaxed);
        if let Some(error) = metrics.failure.lock().unwrap().take() {
            return Err(error.into());
        }
        if last.elapsed() >= Duration::from_secs(1) {
            let blocks = metrics.blocks.load(Relaxed);
            if blocks == 0 || previous == blocks {
                return Err("Native rendering stopped".into());
            }
            previous = blocks;
            last = Instant::now();
        }
        let report = json!({"type":"stats","underruns":metrics.underruns.load(Relaxed),"blocks":metrics.blocks.load(Relaxed),"queueUs":metrics.dwell.load(Relaxed),"dspNs":metrics.render.load(Relaxed),"samples":metrics.samples.load(Relaxed),"revisions":metrics.revisions.load(Relaxed),"position":f64::from_bits(meters[0].load(Relaxed)),
            "playing":meters[1].load(Relaxed)!=0,"tempo":f32::from_bits(meters[2].load(Relaxed) as u32),
            "active":meters[3].load(Relaxed),"driverErrors":stats.errors.load(Relaxed),
            "offsetFrames":stats.offset_frames.load(Relaxed),"periodFrames":stats.callback_frames.load(Relaxed),"streamUs":stats.stream_us.load(Relaxed),"clockGaps":stats.clock_gaps.load(Relaxed),
            "playbackUs":stats.playback_us.load(Relaxed),"timestamps":stats.timestamps.load(Relaxed),
            "late":stats.late.load(Relaxed),"intervals":stats.gaps.load(Relaxed),
            "callbacks":callbacks,"frames":stats.frames.load(Relaxed),"renderNs":stats.render_ns.load(Relaxed)});
        ws.send(Message::text(report.to_string()))?;
    }
}

pub fn serve(mute: bool) -> Result<()> {
    let listener = TcpListener::bind(("127.0.0.1", 8792))?;
    for stream in listener.incoming() {
        let stream = stream?;
        stream.set_nodelay(true)?;
        stream.set_write_timeout(Some(Duration::from_secs(2)))?;
        stream.set_read_timeout(Some(Duration::from_secs(4)))?;
        let config = WebSocketConfig::default()
            .max_message_size(Some(128 * 1024 * 1024))
            .max_frame_size(Some(128 * 1024 * 1024));
        let mut ws = match accept_hdr_with_config(stream, authorize, Some(config)) {
            Ok(socket) => socket,
            Err(reason) => {
                eprintln!("Audio handshake rejected: {reason}");
                continue;
            }
        };
        if let Err(reason) = session(&mut ws, mute) {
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
    #[ignore = "requires a local project client, packed modules and a physical output"]
    fn muted_hardware_profiles() -> Result<()> {
        let listener = TcpListener::bind(("127.0.0.1", 8792))?;
        listener.set_nonblocking(true)?;
        println!("Muted hardware profiles ready");
        for _ in 0..3 {
            let deadline = Instant::now() + Duration::from_secs(30);
            let stream = loop {
                match listener.accept() {
                    Ok((stream, _)) => break stream,
                    Err(error) if error.kind() == std::io::ErrorKind::WouldBlock => {
                        if Instant::now() >= deadline {
                            return Err("Timed out waiting for hardware test client".into());
                        }
                        std::thread::sleep(Duration::from_millis(10));
                    }
                    Err(error) => return Err(error.into()),
                }
            };
            stream.set_nonblocking(false)?;
            stream.set_nodelay(true)?;
            stream.set_write_timeout(Some(Duration::from_secs(2)))?;
            stream.set_read_timeout(Some(Duration::from_secs(4)))?;
            let mut ws = accept_hdr_with_config(stream, authorize, None)
                .map_err(|error| format!("Hardware test handshake failed: {error}"))?;
            session(&mut ws, true)?;
            match ws.flush() {
                Ok(()) | Err(tungstenite::Error::ConnectionClosed) => {}
                Err(error) => return Err(error.into()),
            }
        }
        Ok(())
    }

    #[test]
    fn rejects_other_origins() {
        for origin in [
            "http://localhost:8082",
            "http://localhost:8082.example.com",
            "null",
        ] {
            let req = Request::builder()
                .uri("/jackdaw/v3")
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
}
