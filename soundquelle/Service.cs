namespace Soundquelle;

/// <summary>Zentrale Logik: Einstellungen, Programmliste, Start/Stopp. Wird vom Webserver und von einem Zeitgeber benutzt.</summary>
internal sealed class Service : IDisposable
{
    private readonly object _gate = new();
    private readonly Settings _cfg = Settings.Load();
    private readonly IMixEngine _engine;
    private readonly Timer _timer;
    private List<DeviceInfo> _devices = new();
    private List<object> _rows = new();
    private int _tick;

    public Service()
    {
        _engine = Platform.Demo ? new DemoEngine() : new MixEngine();
        Tick();
        if (_cfg.AutoStart) Start();
        _timer = new Timer(_ => { try { Tick(); } catch { } }, null, 1500, 1500);
    }

    private DeviceInfo? Selected() =>
        _devices.FirstOrDefault(d => d.Name == _cfg.CableDevice)
        ?? _devices.FirstOrDefault(d => d.Name.Contains("CABLE Input", StringComparison.OrdinalIgnoreCase));

    private AppEntry Entry(string exe) { if (!_cfg.Apps.TryGetValue(exe, out var e)) _cfg.Apps[exe] = e = new AppEntry(); return e; }
    private static string NormalizeExe(string? s) { var e = (s ?? "").Trim().ToLowerInvariant(); if (e.EndsWith(".exe")) e = e[..^4]; return e; }

    private void SyncEngine()
    {
        if (_engine.Running) _engine.Sync(_cfg.Apps.Where(kv => kv.Value.Enabled).ToDictionary(kv => kv.Key, kv => kv.Value.Volume / 100f));
    }

    private void Tick()
    {
        lock (_gate)
        {
            if (_tick++ % 4 == 0) _devices = Platform.Devices();
            SyncEngine();
            var running = Platform.AudioApps(out var playing);
            var procs = Platform.Processes().Values.Select(p => p.Exe).ToHashSet();
            var names = new SortedSet<string>(running);
            foreach (var k in _cfg.Apps.Keys) names.Add(k);
            _rows = names.Where(n => n.Length > 0).Select(exe =>
            {
                var e = _cfg.Apps.TryGetValue(exe, out var a) ? a : new AppEntry();
                string status = !procs.Contains(exe) ? "nicht gestartet"
                    : _engine.IsCaptured(exe) ? (playing.Contains(exe) ? "wird übertragen · spielt Ton" : "wird übertragen")
                    : playing.Contains(exe) ? "spielt Ton" : "läuft";
                return (object)new { exe, name = Platform.Pretty(exe), enabled = e.Enabled, volume = e.Volume, status, active = _engine.IsCaptured(exe) };
            }).ToList();
        }
    }

    public object State()
    {
        lock (_gate)
        {
            var sel = Selected();
            return new
            {
                running = _engine.Running,
                peak = _engine.Peak,
                error = _engine.LastError,
                devices = _devices.Select(d => d.Name),
                device = sel?.Name,
                cableFound = sel != null && sel.Name.Contains("CABLE", StringComparison.OrdinalIgnoreCase),
                master = _cfg.MasterVolume,
                autoStart = _cfg.AutoStart,
                demo = Platform.Demo,
                apps = _rows,
            };
        }
    }

    public string? Start()
    {
        lock (_gate)
        {
            var sel = Selected();
            if (sel == null) return "Kein Ausgabegerät gewählt.";
            try { _engine.Start(sel.Id, _cfg.MasterVolume / 100f); SyncEngine(); return null; }
            catch (Exception ex) { return "Start fehlgeschlagen: " + ex.Message; }
        }
    }
    public void Stop() { lock (_gate) _engine.Stop(); }

    public string? SetDevice(string name)
    {
        lock (_gate)
        {
            _cfg.CableDevice = name; _cfg.Save();
            if (!_engine.Running) return null;
            _engine.Stop();
        }
        return Start();
    }
    public void SetMaster(int v) { lock (_gate) { _cfg.MasterVolume = Math.Clamp(v, 0, 150); _engine.MasterVolume = _cfg.MasterVolume / 100f; _cfg.Save(); } }
    public void SetAutoStart(bool on) { lock (_gate) { _cfg.AutoStart = on; _cfg.Save(); } }
    public void SetApp(string exe, bool? enabled, int? volume)
    {
        exe = NormalizeExe(exe); if (exe.Length == 0) return;
        lock (_gate) { var e = Entry(exe); if (enabled != null) e.Enabled = enabled.Value; if (volume != null) e.Volume = Math.Clamp(volume.Value, 0, 200); _cfg.Save(); SyncEngine(); }
        Tick();
    }
    public void RemoveApp(string exe) { lock (_gate) { _cfg.Apps.Remove(NormalizeExe(exe)); _cfg.Save(); SyncEngine(); } Tick(); }
    public void AddApp(string exe) => SetApp(exe, true, null);

    public void Dispose() { _timer.Dispose(); lock (_gate) { _cfg.Save(); _engine.Dispose(); } }
}
