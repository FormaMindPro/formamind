// Cross-platform host memory and swap health telemetry for forma-core.
// Pure ASCII, standard library only plus crate::json (zero external crates).

use std::collections::BTreeMap;
use std::time::Instant;

use crate::json::Json;

const BYTES_PER_GIB: f64 = 1024.0 * 1024.0 * 1024.0;

#[derive(Debug, Clone, PartialEq)]
pub struct MemorySnapshot {
    pub platform: String,
    pub mem_total_bytes: u64,
    pub mem_available_bytes: u64,
    pub swap_total_bytes: u64,
    pub swap_used_bytes: u64,
    pub memory_load_pct: Option<u32>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct HealthReport {
    pub status: String,
    pub platform: String,
    pub mem_total_gb: Option<f64>,
    pub mem_available_gb: Option<f64>,
    pub mem_used_pct: Option<f64>,
    pub swap_used_pct: Option<f64>,
    pub memory_load_pct: Option<u32>,
    pub reason: Option<String>,
    pub elapsed_ms: f64,
}

impl HealthReport {
    pub fn to_json(&self) -> Json {
        let mut map = BTreeMap::new();
        map.insert("status".to_string(), Json::Str(self.status.clone()));
        map.insert("platform".to_string(), Json::Str(self.platform.clone()));
        map.insert(
            "mem_total_gb".to_string(),
            self.mem_total_gb.map(Json::Num).unwrap_or(Json::Null),
        );
        map.insert(
            "mem_available_gb".to_string(),
            self.mem_available_gb.map(Json::Num).unwrap_or(Json::Null),
        );
        map.insert(
            "mem_used_pct".to_string(),
            self.mem_used_pct.map(Json::Num).unwrap_or(Json::Null),
        );
        map.insert(
            "swap_used_pct".to_string(),
            self.swap_used_pct.map(Json::Num).unwrap_or(Json::Null),
        );
        if let Some(load) = self.memory_load_pct {
            map.insert("memory_load_pct".to_string(), Json::Num(load as f64));
        }
        if let Some(ref reason) = self.reason {
            map.insert("reason".to_string(), Json::Str(reason.clone()));
        }
        map.insert("elapsed_ms".to_string(), Json::Num(self.elapsed_ms));
        Json::Obj(map)
    }
}

fn round2(v: f64) -> f64 {
    (v * 100.0).round() / 100.0
}

pub fn classify_health(mem_used_pct: f64, mem_available_gb: f64, swap_used_pct: f64) -> &'static str {
    if !mem_used_pct.is_finite() || !mem_available_gb.is_finite() || !swap_used_pct.is_finite() {
        return "UNKNOWN";
    }
    if mem_used_pct >= 92.0 || mem_available_gb < 1.5 || swap_used_pct >= 90.0 {
        "CRITICAL"
    } else if mem_used_pct >= 82.0 || mem_available_gb < 3.0 || swap_used_pct >= 75.0 {
        "WARNING"
    } else {
        "OK"
    }
}

pub fn report_from_snapshot(snap: MemorySnapshot, elapsed_ms: f64) -> HealthReport {
    if snap.mem_total_bytes == 0 {
        return HealthReport {
            status: "UNKNOWN".to_string(),
            platform: snap.platform,
            mem_total_gb: None,
            mem_available_gb: None,
            mem_used_pct: None,
            swap_used_pct: None,
            memory_load_pct: snap.memory_load_pct,
            reason: Some("total physical memory reported as zero".to_string()),
            elapsed_ms: round2(elapsed_ms),
        };
    }

    let total_gb = snap.mem_total_bytes as f64 / BYTES_PER_GIB;
    let avail_bytes = snap.mem_available_bytes.min(snap.mem_total_bytes);
    let avail_gb = avail_bytes as f64 / BYTES_PER_GIB;
    let used_bytes = snap.mem_total_bytes.saturating_sub(avail_bytes);
    let mem_used_pct = (used_bytes as f64 / snap.mem_total_bytes as f64) * 100.0;
    let swap_used_pct = if snap.swap_total_bytes > 0 {
        (snap.swap_used_bytes.min(snap.swap_total_bytes) as f64 / snap.swap_total_bytes as f64) * 100.0
    } else {
        0.0
    };

    let status = classify_health(mem_used_pct, avail_gb, swap_used_pct).to_string();

    HealthReport {
        status,
        platform: snap.platform,
        mem_total_gb: Some(round2(total_gb)),
        mem_available_gb: Some(round2(avail_gb)),
        mem_used_pct: Some(round2(mem_used_pct)),
        swap_used_pct: Some(round2(swap_used_pct)),
        memory_load_pct: snap.memory_load_pct,
        reason: None,
        elapsed_ms: round2(elapsed_ms),
    }
}

pub fn unknown_report(platform: &str, reason: String, elapsed_ms: f64) -> HealthReport {
    HealthReport {
        status: "UNKNOWN".to_string(),
        platform: platform.to_string(),
        mem_total_gb: None,
        mem_available_gb: None,
        mem_used_pct: None,
        swap_used_pct: None,
        memory_load_pct: None,
        reason: Some(reason),
        elapsed_ms: round2(elapsed_ms),
    }
}

#[cfg(windows)]
mod os_impl {
    use super::MemorySnapshot;

    #[repr(C)]
    struct MemoryStatusEx {
        dw_length: u32,
        dw_memory_load: u32,
        ull_total_phys: u64,
        ull_avail_phys: u64,
        ull_total_page_file: u64,
        ull_avail_page_file: u64,
        ull_total_virtual: u64,
        ull_avail_virtual: u64,
        ull_avail_extended_virtual: u64,
    }

    #[link(name = "kernel32")]
    extern "system" {
        fn GlobalMemoryStatusEx(lp_buffer: *mut MemoryStatusEx) -> i32;
    }

    pub fn platform_name() -> &'static str {
        "windows"
    }

    pub fn read_os_snapshot() -> Result<MemorySnapshot, String> {
        let mut status = MemoryStatusEx {
            dw_length: std::mem::size_of::<MemoryStatusEx>() as u32,
            dw_memory_load: 0,
            ull_total_phys: 0,
            ull_avail_phys: 0,
            ull_total_page_file: 0,
            ull_avail_page_file: 0,
            ull_total_virtual: 0,
            ull_avail_virtual: 0,
            ull_avail_extended_virtual: 0,
        };
        // Safety: dw_length equals the struct size and status is valid writable stack memory.
        let ok = unsafe { GlobalMemoryStatusEx(&mut status as *mut MemoryStatusEx) };
        if ok == 0 {
            return Err(format!(
                "GlobalMemoryStatusEx failed: {}",
                std::io::Error::last_os_error()
            ));
        }
        if status.ull_total_phys == 0 {
            return Err("GlobalMemoryStatusEx returned zero ullTotalPhys".to_string());
        }
        let swap_total = status.ull_total_page_file;
        let swap_used = status
            .ull_total_page_file
            .saturating_sub(status.ull_avail_page_file);
        Ok(MemorySnapshot {
            platform: platform_name().to_string(),
            mem_total_bytes: status.ull_total_phys,
            mem_available_bytes: status.ull_avail_phys.min(status.ull_total_phys),
            swap_total_bytes: swap_total,
            swap_used_bytes: swap_used.min(swap_total),
            memory_load_pct: Some(status.dw_memory_load),
        })
    }
}

#[cfg(target_os = "linux")]
mod os_impl {
    use std::fs;

    use super::{parse_proc_meminfo, MemorySnapshot};

    pub fn platform_name() -> &'static str {
        "linux"
    }

    pub fn read_os_snapshot() -> Result<MemorySnapshot, String> {
        let content = fs::read_to_string("/proc/meminfo")
            .map_err(|e| format!("failed to read /proc/meminfo: {e}"))?;
        parse_proc_meminfo(&content)
    }
}

#[cfg(target_os = "macos")]
mod os_impl {
    use std::process::Command;

    use super::{parse_macos_memory, MemorySnapshot};

    pub fn platform_name() -> &'static str {
        "macos"
    }

    pub fn read_os_snapshot() -> Result<MemorySnapshot, String> {
        let sysctl_out = Command::new("sysctl")
            .args(["-n", "hw.memsize"])
            .output()
            .map_err(|e| format!("sysctl hw.memsize failed: {e}"))?;
        if !sysctl_out.status.success() {
            return Err(format!("sysctl hw.memsize exited with {}", sysctl_out.status));
        }
        let memsize_str = String::from_utf8_lossy(&sysctl_out.stdout);

        let vm_out = Command::new("vm_stat")
            .output()
            .map_err(|e| format!("vm_stat failed: {e}"))?;
        if !vm_out.status.success() {
            return Err(format!("vm_stat exited with {}", vm_out.status));
        }
        let vm_str = String::from_utf8_lossy(&vm_out.stdout);

        let swap_str = Command::new("sysctl")
            .args(["-n", "vm.swapusage"])
            .output()
            .ok()
            .filter(|o| o.status.success())
            .map(|o| String::from_utf8_lossy(&o.stdout).into_owned());

        parse_macos_memory(&memsize_str, &vm_str, swap_str.as_deref())
    }
}

#[cfg(not(any(windows, target_os = "linux", target_os = "macos")))]
mod os_impl {
    use super::MemorySnapshot;

    pub fn platform_name() -> &'static str {
        std::env::consts::OS
    }

    pub fn read_os_snapshot() -> Result<MemorySnapshot, String> {
        Err(format!("unsupported platform: {}", platform_name()))
    }
}

pub fn parse_proc_meminfo(content: &str) -> Result<MemorySnapshot, String> {
    let mut mem_total_kb: Option<u64> = None;
    let mut mem_avail_kb: Option<u64> = None;
    let mut mem_free_kb: Option<u64> = None;
    let mut buffers_kb: Option<u64> = None;
    let mut cached_kb: Option<u64> = None;
    let mut swap_total_kb: Option<u64> = None;
    let mut swap_free_kb: Option<u64> = None;

    for line in content.lines() {
        let mut parts = line.split_whitespace();
        let key = match parts.next() {
            Some(k) => k,
            None => continue,
        };
        let val = match parts.next().and_then(|v| v.parse::<u64>().ok()) {
            Some(v) => v,
            None => continue,
        };
        match key {
            "MemTotal:" => mem_total_kb = Some(val),
            "MemAvailable:" => mem_avail_kb = Some(val),
            "MemFree:" => mem_free_kb = Some(val),
            "Buffers:" => buffers_kb = Some(val),
            "Cached:" => cached_kb = Some(val),
            "SwapTotal:" => swap_total_kb = Some(val),
            "SwapFree:" => swap_free_kb = Some(val),
            _ => {}
        }
    }

    let total_kb = mem_total_kb.ok_or_else(|| "MemTotal missing in /proc/meminfo".to_string())?;
    if total_kb == 0 {
        return Err("MemTotal is zero in /proc/meminfo".to_string());
    }
    let avail_kb = mem_avail_kb
        .or_else(|| {
            mem_free_kb.map(|f| {
                f.saturating_add(buffers_kb.unwrap_or(0))
                    .saturating_add(cached_kb.unwrap_or(0))
            })
        })
        .ok_or_else(|| "MemAvailable missing in /proc/meminfo".to_string())?;

    let sw_total_kb = swap_total_kb.unwrap_or(0);
    let sw_free_kb = swap_free_kb.unwrap_or(sw_total_kb);
    let sw_used_kb = sw_total_kb.saturating_sub(sw_free_kb);

    Ok(MemorySnapshot {
        platform: "linux".to_string(),
        mem_total_bytes: total_kb.saturating_mul(1024),
        mem_available_bytes: avail_kb.min(total_kb).saturating_mul(1024),
        swap_total_bytes: sw_total_kb.saturating_mul(1024),
        swap_used_bytes: sw_used_kb.saturating_mul(1024),
        memory_load_pct: None,
    })
}

#[allow(dead_code)]
fn parse_size_mb(token: &str) -> Option<u64> {
    let trimmed = token.trim();
    if trimmed.is_empty() {
        return None;
    }
    let (num_str, mult) = if let Some(s) = trimmed.strip_suffix('G') {
        (s, 1024.0 * 1024.0 * 1024.0)
    } else if let Some(s) = trimmed.strip_suffix('M') {
        (s, 1024.0 * 1024.0)
    } else if let Some(s) = trimmed.strip_suffix('K') {
        (s, 1024.0)
    } else {
        (trimmed, 1.0)
    };
    let val: f64 = num_str.parse().ok()?;
    if !val.is_finite() || val < 0.0 {
        return None;
    }
    Some((val * mult).round() as u64)
}

#[allow(dead_code)]
pub fn parse_macos_memory(
    memsize_raw: &str,
    vm_stat_raw: &str,
    swapusage_raw: Option<&str>,
) -> Result<MemorySnapshot, String> {
    let total_bytes: u64 = memsize_raw
        .trim()
        .parse()
        .map_err(|_| "invalid sysctl hw.memsize output".to_string())?;
    if total_bytes == 0 {
        return Err("hw.memsize is zero".to_string());
    }

    let mut page_size: u64 = 4096;
    let mut pages_free: u64 = 0;
    let mut pages_inactive: u64 = 0;
    let mut pages_speculative: u64 = 0;
    let mut pages_purgeable: u64 = 0;
    let mut saw_page_stat = false;

    for line in vm_stat_raw.lines() {
        if let Some(idx) = line.find("page size of ") {
            let rest = &line[idx + "page size of ".len()..];
            if let Some(end) = rest.find(' ') {
                if let Ok(ps) = rest[..end].trim().parse::<u64>() {
                    if ps > 0 {
                        page_size = ps;
                    }
                }
            }
            continue;
        }
        if let Some((k, v)) = line.split_once(':') {
            let digits = v.trim().trim_end_matches('.').trim();
            let count = match digits.parse::<u64>() {
                Ok(n) => n,
                Err(_) => continue,
            };
            let key = k.trim();
            match key {
                "Pages free" => {
                    pages_free = count;
                    saw_page_stat = true;
                }
                "Pages inactive" => {
                    pages_inactive = count;
                    saw_page_stat = true;
                }
                "Pages speculative" => {
                    pages_speculative = count;
                    saw_page_stat = true;
                }
                "Pages purgeable" => {
                    pages_purgeable = count;
                    saw_page_stat = true;
                }
                _ => {}
            }
        }
    }

    if !saw_page_stat {
        return Err("missing page counters in vm_stat".to_string());
    }

    let avail_pages = pages_free
        .saturating_add(pages_inactive)
        .saturating_add(pages_speculative)
        .saturating_add(pages_purgeable);
    let avail_bytes = avail_pages.saturating_mul(page_size).min(total_bytes);

    let mut swap_total_bytes: u64 = 0;
    let mut swap_used_bytes: u64 = 0;
    if let Some(sw) = swapusage_raw {
        let tokens: Vec<&str> = sw.split_whitespace().collect();
        for i in 0..tokens.len() {
            if tokens[i] == "total" && i + 2 < tokens.len() && tokens[i + 1] == "=" {
                if let Some(b) = parse_size_mb(tokens[i + 2]) {
                    swap_total_bytes = b;
                }
            } else if tokens[i] == "used" && i + 2 < tokens.len() && tokens[i + 1] == "=" {
                if let Some(b) = parse_size_mb(tokens[i + 2]) {
                    swap_used_bytes = b;
                }
            }
        }
    }

    Ok(MemorySnapshot {
        platform: "macos".to_string(),
        mem_total_bytes: total_bytes,
        mem_available_bytes: avail_bytes,
        swap_total_bytes,
        swap_used_bytes: swap_used_bytes.min(swap_total_bytes),
        memory_load_pct: None,
    })
}

pub fn read_host_health() -> HealthReport {
    let start = Instant::now();
    match os_impl::read_os_snapshot() {
        Ok(snap) => {
            let elapsed_ms = start.elapsed().as_secs_f64() * 1000.0;
            report_from_snapshot(snap, elapsed_ms)
        }
        Err(reason) => {
            let elapsed_ms = start.elapsed().as_secs_f64() * 1000.0;
            unknown_report(os_impl::platform_name(), reason, elapsed_ms)
        }
    }
}

pub fn run(args: &[String]) -> i32 {
    let mut json_out = false;
    let mut show_help = false;
    for arg in args {
        match arg.as_str() {
            "--json" => json_out = true,
            "--help" | "-h" => show_help = true,
            other => {
                eprintln!("forma-core health: unknown argument '{other}'");
                eprintln!("Usage: forma-core health [--json]");
                return 2;
            }
        }
    }

    if show_help {
        println!("Usage: forma-core health [--json]");
        return 0;
    }

    let report = read_host_health();
    if json_out {
        println!("{}", report.to_json().to_json_string());
    } else if report.status == "UNKNOWN" {
        println!(
            "health: {} ({}) reason={}, {} ms",
            report.status,
            report.platform,
            report.reason.as_deref().unwrap_or("unavailable"),
            report.elapsed_ms
        );
    } else {
        println!(
            "health: {} ({}) mem={}/{} GB avail ({}% used), swap={}% used, {} ms",
            report.status,
            report.platform,
            report.mem_available_gb.unwrap_or(0.0),
            report.mem_total_gb.unwrap_or(0.0),
            report.mem_used_pct.unwrap_or(0.0),
            report.swap_used_pct.unwrap_or(0.0),
            report.elapsed_ms
        );
    }

    0
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::json::parse;

    #[test]
    fn classify_thresholds_ok_warning_critical() {
        assert_eq!(classify_health(50.0, 16.0, 10.0), "OK");
        assert_eq!(classify_health(81.9, 3.0, 74.9), "OK");

        // WARNING triggers on mem_used_pct >= 82.0, mem_available_gb < 3.0, or swap_used_pct >= 75.0
        assert_eq!(classify_health(82.0, 10.0, 10.0), "WARNING");
        assert_eq!(classify_health(50.0, 2.99, 10.0), "WARNING");
        assert_eq!(classify_health(50.0, 10.0, 75.0), "WARNING");

        // CRITICAL triggers on mem_used_pct >= 92.0, mem_available_gb < 1.5, or swap_used_pct >= 90.0
        assert_eq!(classify_health(92.0, 10.0, 10.0), "CRITICAL");
        assert_eq!(classify_health(50.0, 1.49, 10.0), "CRITICAL");
        assert_eq!(classify_health(50.0, 10.0, 90.0), "CRITICAL");

        // Non-finite inputs fail-open to UNKNOWN
        assert_eq!(classify_health(f64::NAN, 10.0, 10.0), "UNKNOWN");
        assert_eq!(classify_health(50.0, f64::INFINITY, 10.0), "UNKNOWN");
    }

    #[test]
    fn json_serialization_roundtrip() {
        let snap = MemorySnapshot {
            platform: "linux".to_string(),
            mem_total_bytes: 32 * 1024 * 1024 * 1024,
            mem_available_bytes: 16 * 1024 * 1024 * 1024,
            swap_total_bytes: 8 * 1024 * 1024 * 1024,
            swap_used_bytes: 2 * 1024 * 1024 * 1024,
            memory_load_pct: Some(50),
        };
        let report = report_from_snapshot(snap, 1.25);
        assert_eq!(report.status, "OK");
        let serialized = report.to_json().to_json_string();
        let parsed = parse(&serialized).expect("valid JSON");
        assert_eq!(parsed.get("status").and_then(|v| v.as_str()), Some("OK"));
        assert_eq!(parsed.get("platform").and_then(|v| v.as_str()), Some("linux"));
        assert_eq!(parsed.get("mem_total_gb").and_then(|v| v.as_f64()), Some(32.0));
        assert_eq!(parsed.get("mem_available_gb").and_then(|v| v.as_f64()), Some(16.0));
        assert_eq!(parsed.get("mem_used_pct").and_then(|v| v.as_f64()), Some(50.0));
        assert_eq!(parsed.get("swap_used_pct").and_then(|v| v.as_f64()), Some(25.0));

        let unk = unknown_report("windows", "probe error".to_string(), 0.4);
        let unk_parsed = parse(&unk.to_json().to_json_string()).expect("valid unknown JSON");
        assert_eq!(unk_parsed.get("status").and_then(|v| v.as_str()), Some("UNKNOWN"));
        assert_eq!(unk_parsed.get("reason").and_then(|v| v.as_str()), Some("probe error"));
    }

    #[test]
    fn parse_proc_meminfo_handles_standard_and_fallback() {
        let sample = "\
MemTotal:       33554432 kB
MemFree:         4194304 kB
MemAvailable:   16777216 kB
Buffers:         1048576 kB
Cached:          8388608 kB
SwapTotal:       8388608 kB
SwapFree:        6291456 kB
";
        let snap = parse_proc_meminfo(sample).expect("parse meminfo");
        assert_eq!(snap.platform, "linux");
        assert_eq!(snap.mem_total_bytes, 32 * 1024 * 1024 * 1024);
        assert_eq!(snap.mem_available_bytes, 16 * 1024 * 1024 * 1024);
        assert_eq!(snap.swap_total_bytes, 8 * 1024 * 1024 * 1024);
        assert_eq!(snap.swap_used_bytes, 2 * 1024 * 1024 * 1024);

        let report = report_from_snapshot(snap, 0.5);
        assert_eq!(report.status, "OK");
        assert_eq!(report.mem_used_pct, Some(50.0));
        assert_eq!(report.swap_used_pct, Some(25.0));
    }

    #[test]
    fn parse_macos_vm_stat_and_swap() {
        let memsize = "17179869184\n";
        let vm_stat = "\
Mach Virtual Memory Statistics: (page size of 16384 bytes)
Pages free:                               100000.
Pages active:                             300000.
Pages inactive:                           100000.
Pages speculative:                         20000.
Pages purgeable:                           42144.
";
        let swap = "total = 2048.00M  used = 512.00M  free = 1536.00M  (encrypted)\n";
        let snap = parse_macos_memory(memsize, vm_stat, Some(swap)).expect("parse macos");
        assert_eq!(snap.platform, "macos");
        assert_eq!(snap.mem_total_bytes, 17_179_869_184);
        assert_eq!(snap.mem_available_bytes, (100_000 + 100_000 + 20_000 + 42_144) * 16384);
        assert_eq!(snap.swap_total_bytes, 2048 * 1024 * 1024);
        assert_eq!(snap.swap_used_bytes, 512 * 1024 * 1024);
    }

    #[test]
    fn live_read_host_health_smoke() {
        let report = read_host_health();
        assert!(
            matches!(report.status.as_str(), "OK" | "WARNING" | "CRITICAL" | "UNKNOWN"),
            "unexpected status: {}",
            report.status
        );
        if report.status != "UNKNOWN" {
            assert!(report.mem_total_gb.unwrap_or(0.0) > 0.0);
            assert!(report.mem_available_gb.is_some());
            assert!(report.mem_used_pct.is_some());
            assert!(report.swap_used_pct.is_some());
        }
        let parsed = parse(&report.to_json().to_json_string()).expect("live JSON valid");
        assert_eq!(
            parsed.get("status").and_then(|v| v.as_str()),
            Some(report.status.as_str())
        );
    }
}
