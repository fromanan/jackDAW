use jackdaw_native_audio::Block;
use serde_json::Value;
use std::{fs, time::Instant};
use wasmtime::{
    Engine, Error, Global, GlobalType, Instance, Linker, Memory, MemoryType, Module, Mutability,
    Ref, RefType, Result, Store, Table, TableType, TypedFunc, Val, ValType,
};

struct Loader {
    store: Store<()>,
    memory: Memory,
    table: Table,
    main: Instance,
    linker: Linker<()>,
}

impl Loader {
    fn write(&mut self, data: &[u8]) -> Result<u32> {
        let len = u32::try_from(data.len())?;
        let ptr = self
            .main
            .get_typed_func::<u32, u32>(&mut self.store, "input_reserve")?
            .call(&mut self.store, len)?;
        self.memory.write(&mut self.store, ptr as usize, data)?;
        Ok(len)
    }

    fn call(&mut self, name: &str, args: &[u32]) -> Result<()> {
        let args: Vec<_> = args.iter().map(|value| Val::I32(*value as i32)).collect();
        self.main
            .get_func(&mut self.store, name)
            .ok_or_else(|| Error::msg("Missing engine export"))?
            .call(&mut self.store, &args, &mut [])
    }

    fn link(&mut self, module: Module, spec: &Value, name: &str, rate: u32) -> Result<()> {
        let store = &mut self.store;
        let alloc = self
            .main
            .get_typed_func::<u32, u32>(&mut *store, "device_alloc")?;
        let base = alloc.call(&mut *store, spec["memorySize"].as_u64().unwrap() as u32)?;
        let table_base = self.table.grow(
            &mut *store,
            spec["tableSize"].as_u64().unwrap(),
            Ref::Func(None),
        )? as u32;
        let stack = alloc.call(&mut *store, 262144)? + 262144;
        let mut linker = self.linker.clone();
        for (key, value, mode) in [
            ("__memory_base", base, Mutability::Const),
            ("__table_base", table_base, Mutability::Const),
            ("__stack_pointer", stack, Mutability::Var),
        ] {
            let global = Global::new(
                &mut *store,
                GlobalType::new(ValType::I32, mode),
                Val::I32(value as i32),
            )?;
            linker.define(&*store, "env", key, global)?;
        }
        let device = linker.instantiate(&mut *store, &module)?;
        for key in ["__wasm_apply_data_relocs", "__wasm_call_ctors"] {
            if let Some(func) = device.get_func(&mut *store, key) {
                func.call(&mut *store, &[], &mut [])?;
            }
        }
        let size = device
            .get_typed_func::<f32, u32>(&mut *store, "state_size")?
            .call(&mut *store, rate as f32)?;
        let mut hook = |key: &str| -> Result<u32> {
            let Some(func) = device.get_func(&mut *store, key) else {
                return Ok(0);
            };
            Ok(self.table.grow(&mut *store, 1, Ref::Func(Some(func)))? as u32)
        };
        let events = hook("process_events")?;
        let process = if events == 0 {
            hook("process")?
        } else {
            events
        };
        if process == 0 {
            return Err(Error::msg("Missing device processor"));
        }
        let hooks = (
            hook("init")?,
            hook("parameter_changed")?,
            hook("field_changed")?,
            hook("sample_changed")?,
            hook("soundfont_changed")?,
            hook("reset")?,
            hook("terminate")?,
        );
        let release = hook("release_all")?;
        let table = hook("table_changed")?;
        let data = hook("data_changed")?;
        let mut field = |key: &str| -> Result<u32> {
            let Some(func) = device.get_func(&mut *store, key) else {
                return Ok(0);
            };
            func.typed::<(), u32>(&*store)?.call(&mut *store, ())
        };
        let kind = field("kind")?;
        let midi = field("midi_effects_field")?;
        let audio = field("audio_effects_field")?;
        let params = field("observe_param_collection_field")?;
        let samples = field("observe_sample_collection_field")?;
        let side = field("observe_sidechain_collection_field")?;
        let records = field("observe_record_collection_field")?;
        let buffers = field("observe_buffer_collection_field")?;
        let args = [
            process, size, kind, hooks.0, hooks.1, hooks.2, hooks.3, hooks.4, hooks.5, hooks.6,
            midi, audio, params, samples,
        ]
        .map(|value| Val::I32(value as i32));
        let mut result = [Val::I32(0)];
        self.main
            .get_func(&mut *store, "device_register")
            .unwrap()
            .call(&mut *store, &args, &mut result)?;
        let id = result[0].unwrap_i32() as u32;
        let len = self.write(name.as_bytes())?;
        self.call("device_set_box_type", &[id, len])?;
        for (key, value) in [
            ("device_set_release_all", release),
            ("device_set_table_changed", table),
            ("device_set_sidechain_collection_field", side),
        ] {
            if value != 0 {
                self.call(key, &[id, value])?;
            }
        }
        if records != 0 || buffers != 0 {
            self.call(
                "device_set_record_collection",
                &[id, records, buffers, data],
            )?;
        }
        Ok(())
    }
}
fn project_types(mut bytes: &[u8]) -> Result<std::collections::HashSet<String>> {
    fn take<'a>(bytes: &mut &'a [u8], len: usize) -> Result<&'a [u8]> {
        bytes
            .split_off(..len)
            .ok_or_else(|| Error::msg("Truncated graph"))
    }
    fn number(bytes: &mut &[u8]) -> Result<usize> {
        Ok(u32::from_be_bytes(take(bytes, 4)?.try_into()?) as usize)
    }
    fn string(bytes: &mut &[u8]) -> Result<String> {
        let size = number(bytes)?;
        if size > 256 {
            return Err(Error::msg("Invalid box type"));
        }
        Ok(String::from_utf16(
            &take(bytes, size * 2)?
                .chunks_exact(2)
                .map(|pair| u16::from_be_bytes([pair[0], pair[1]]))
                .collect::<Vec<_>>(),
        )?)
    }
    let mut names = std::collections::HashSet::new();
    for _ in 0..number(&mut bytes)? {
        if string(&mut bytes)? != "new" {
            return Err(Error::msg("Expected complete project snapshot"));
        }
        take(&mut bytes, 16)?;
        let name = string(&mut bytes)?;
        if matches!(
            name.as_str(),
            "AudioFileBox" | "SoundfontFileBox" | "SoundfontDeviceBox" | "AudioRegionBox"
        ) {
            return Err(Error::msg("External audio assets require Browser Audio"));
        }
        names.insert(name);
        let len = number(&mut bytes)?;
        take(&mut bytes, len)?;
    }
    if !bytes.is_empty() || !names.contains("TimelineBox") {
        return Err(Error::msg("Invalid project snapshot"));
    }
    Ok(names)
}

pub struct Graph {
    pub playing: bool,
    pub tempo: f32,
    store: Store<()>,
    memory: Memory,
    render: TypedFunc<(), ()>,
    play: TypedFunc<(), ()>,
    stop: TypedFunc<(), ()>,
    pause: TypedFunc<(), ()>,
    seek: TypedFunc<f64, ()>,
    output: TypedFunc<(), u32>,
    state: TypedFunc<(), u32>,
}

impl Graph {
    pub fn load(snapshot: &[u8], rate: u32) -> Result<Self> {
        let names = project_types(snapshot)?;
        let dir = std::env::current_exe()?.with_file_name("modules");
        let manifest: Value = serde_json::from_slice(&fs::read(dir.join("manifest.json"))?)?;
        let engine = Engine::default();
        let mut store = Store::new(&engine, ());
        let memory = Memory::new(&mut store, MemoryType::new(256, Some(8192)))?;
        let table = Table::new(
            &mut store,
            TableType::new(RefType::FUNCREF, 512, None),
            Ref::Func(None),
        )?;
        let mut linker = Linker::new(&engine);
        linker.define(&store, "env", "memory", memory)?;
        linker.define(&store, "env", "__indirect_function_table", table)?;
        let start = Instant::now();
        linker.func_wrap("env", "host_perf_now", move || {
            start.elapsed().as_secs_f64() * 1e6
        })?;
        let main = linker.instantiate(
            &mut store,
            &Module::from_file(&engine, dir.join("engine.wasm"))?,
        )?;
        main.get_typed_func::<f32, ()>(&mut store, "init")?
            .call(&mut store, rate as f32)?;
        linker.allow_shadowing(true);
        linker.instance(&mut store, "env", main)?;
        let mut loader = Loader {
            store,
            memory,
            main,
            table,
            linker,
        };
        for name in &names {
            if manifest["composites"]
                .as_array()
                .unwrap()
                .iter()
                .any(|entry| entry["boxType"] == name.as_str())
            {
                continue;
            }
            let spec = manifest["devices"]
                .as_array()
                .unwrap()
                .iter()
                .find(|entry| entry["boxType"] == name.as_str());
            if spec.is_none() && !name.ends_with("DeviceBox") {
                continue;
            }
            let spec = spec
                .filter(|entry| entry["supported"] == true)
                .ok_or_else(|| Error::msg(format!("{name} requires Browser Audio")))?;
            loader.link(
                Module::from_file(&engine, dir.join(format!("{name}.wasm")))?,
                spec,
                name,
                rate,
            )?;
        }
        for spec in manifest["composites"].as_array().unwrap() {
            let name = spec["boxType"].as_str().unwrap();
            if names.contains(name) {
                loader.write(name.as_bytes())?;
                let args: Vec<_> = spec["args"]
                    .as_array()
                    .unwrap()
                    .iter()
                    .map(|arg| arg.as_i64().unwrap() as u32)
                    .collect();
                loader.call(spec["name"].as_str().unwrap(), &args)?;
            }
        }
        let len = loader.write(snapshot)?;
        let mut store = loader.store;
        if main
            .get_typed_func::<u32, i32>(&mut store, "apply_updates")?
            .call(&mut store, len)?
            != 0
            || main
                .get_typed_func::<(), i32>(&mut store, "bind")?
                .call(&mut store, ())?
                != 0
        {
            return Err(Error::msg("Engine rejected project"));
        }
        let mut graph = Self {
            playing: false,
            tempo: 0.0,
            render: main.get_typed_func(&mut store, "render")?,
            output: main.get_typed_func(&mut store, "output_ptr")?,
            state: main.get_typed_func(&mut store, "engine_state_ptr")?,
            play: main.get_typed_func(&mut store, "play")?,
            pause: main.get_typed_func(&mut store, "pause")?,
            stop: main.get_typed_func(&mut store, "stop")?,
            seek: main.get_typed_func(&mut store, "set_position")?,
            store,
            memory,
        };
        graph.transport(1, 0.0)?;
        for _ in 0..16 {
            graph.block(&mut [0.0; 256])?;
        }
        graph.transport(0, 0.0)?;
        Ok(graph)
    }
    pub fn transport(&mut self, action: u8, position: f64) -> Result<()> {
        match action {
            0 => self.stop.call(&mut self.store, ()),
            1 => {
                self.seek.call(&mut self.store, position)?;
                self.play.call(&mut self.store, ())
            }
            2 => self.pause.call(&mut self.store, ()),
            _ => self.seek.call(&mut self.store, position),
        }
    }
    pub fn block(&mut self, out: &mut Block) -> Result<f64> {
        self.render.call(&mut self.store, ())?;
        let ptr = self.output.call(&mut self.store, ())? as usize;
        let state = self.state.call(&mut self.store, ())? as usize;
        let data = self.memory.data(&self.store);
        for (sample, bytes) in out.iter_mut().zip(
            data.get(ptr..ptr + 1024)
                .ok_or_else(|| Error::msg("Invalid output"))?
                .chunks_exact(4),
        ) {
            *sample = f32::from_le_bytes(bytes.try_into()?);
        }
        let view = data
            .get(state..state + 17)
            .ok_or_else(|| Error::msg("Invalid transport"))?;
        self.playing = view[16] != 0;
        self.tempo = f32::from_be_bytes(view[4..8].try_into()?);
        Ok(f32::from_be_bytes(view[..4].try_into()?) as f64)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn snapshot_rejects_pcm_and_truncation() {
        assert!(project_types(&[0; 1024]).is_err());
        let mut bytes = 1u32.to_be_bytes().to_vec();
        for name in ["new", "TimelineBox"] {
            bytes.extend((name.len() as u32).to_be_bytes());
            bytes.extend(name.encode_utf16().flat_map(u16::to_be_bytes));
            if name == "new" {
                bytes.extend([0; 16]);
            }
        }
        bytes.extend(0u32.to_be_bytes());
        assert!(project_types(&bytes).unwrap().contains("TimelineBox"));
        for end in 0..bytes.len() {
            assert!(project_types(&bytes[..end]).is_err());
        }
        bytes.push(0);
        assert!(project_types(&bytes).is_err());
    }
}
