using NAudio.CoreAudioApi;
using NAudio.Wave;
using NAudio.Wave.SampleProviders;

namespace Soundquelle;

/// <summary>
/// Mischt den Ton ausgewaehlter Programme und gibt ihn auf EIN Geraet aus (normalerweise "CABLE Input" von VB-CABLE).
/// Die Programme selbst laufen unveraendert weiter ueber Lautsprecher/Kopfhoerer, du hoerst sie also wie gewohnt.
/// </summary>
internal sealed class MixEngine : IMixEngine
{
    private sealed class Source
    {
        public int Pid; public string Exe = "";
        public AppLoopbackCapture Cap = null!;
        public BufferedWaveProvider Buffer = null!;
        public VolumeSampleProvider Volume = null!;
        public ISampleProvider Input = null!;
    }

    private WasapiOut? _out;
    private MixingSampleProvider? _mixer;
    private VolumeSampleProvider? _master;
    private GateProvider? _gate;
    private MixingSampleProvider? _final;
    private SignalGenerator? _tone;
    private bool _muted;
    private int _rate = 48000;
    private readonly Dictionary<int, Source> _sources = new();
    private readonly Dictionary<string, DateTime> _retryAt = new();
    public string? LastError { get; private set; }
    private volatile float _peak;
    public float Peak => _peak;
    public bool Running => _out != null;
    public float MasterVolume { set { if (_master != null) _master.Volume = value; } }

    /// <summary>Stumm: nichts geht mehr in die Soundquelle (die Programme selbst bleiben fuer dich hoerbar).</summary>
    public bool Muted { set { _muted = value; if (_gate != null) _gate.Open = !value; } }

    /// <summary>Sehr leiser Signalton (ca. -48 dBFS) direkt am Ausgang, auch wenn stumm. Haelt die Quelle "aktiv", falls sonst nichts spielt.</summary>
    public bool Tone
    {
        set
        {
            if (_final == null) return;
            if (value && _tone == null) { _tone = new SignalGenerator(_rate, 2) { Frequency = 1000, Gain = 0.004, Type = SignalGeneratorType.Sin }; _final.AddMixerInput(_tone); }
            else if (!value && _tone != null) { _final.RemoveMixerInput(_tone); _tone = null; }
        }
    }

    public void Start(string deviceId, float masterVolume)
    {
        Stop();
        using var en = new MMDeviceEnumerator();
        var device = en.GetDevice(deviceId);
        _rate = device.AudioClient.MixFormat.SampleRate;
        _mixer = new MixingSampleProvider(WaveFormat.CreateIeeeFloatWaveFormat(_rate, 2)) { ReadFully = true };
        _master = new VolumeSampleProvider(_mixer) { Volume = masterVolume };
        _gate = new GateProvider(_master) { Open = !_muted };
        _final = new MixingSampleProvider(WaveFormat.CreateIeeeFloatWaveFormat(_rate, 2)) { ReadFully = true };
        _final.AddMixerInput(_gate);
        var meter = new MeteringSampleProvider(_final, Math.Max(1, _rate / 20));
        meter.StreamVolume += (_, e) => _peak = e.MaxSampleValues.Length > 0 ? e.MaxSampleValues.Max() : 0;
        _out = new WasapiOut(device, AudioClientShareMode.Shared, true, 60);
        _out.Init(new SampleToWaveProvider(meter));
        _out.Play();
        LastError = null;
    }

    public void Stop()
    {
        foreach (var s in _sources.Values.ToList()) Remove(s);
        _sources.Clear();
        if (_out != null) { try { _out.Stop(); } catch { } _out.Dispose(); _out = null; }
        _mixer = null; _master = null; _gate = null; _final = null; _tone = null; _peak = 0;
    }

    /// <summary>Gleicht die laufenden Abgriffe mit der Wunschliste ab (exe-Name -> Lautstaerke 0..2). Alle paar Sekunden aufrufen.</summary>
    public void Sync(IReadOnlyDictionary<string, float> wanted)
    {
        if (_mixer == null) return;
        var all = Native.Processes();
        var wantedPids = new Dictionary<int, string>();
        foreach (var (exe, _) in wanted)
            foreach (var pid in Native.Roots(all, exe)) wantedPids[pid] = exe;

        foreach (var s in _sources.Values.ToList())
            if (!wantedPids.ContainsKey(s.Pid)) { Remove(s); _sources.Remove(s.Pid); }

        foreach (var (pid, exe) in wantedPids)
        {
            if (_sources.TryGetValue(pid, out var have)) { have.Volume.Volume = wanted[exe]; continue; }
            if (_retryAt.TryGetValue(exe, out var t) && DateTime.UtcNow < t) continue;
            try { _sources[pid] = Add(pid, exe, wanted[exe]); _retryAt.Remove(exe); }
            catch (Exception ex) { LastError = $"{exe}: {ex.Message}"; _retryAt[exe] = DateTime.UtcNow.AddSeconds(15); }
        }
    }

    public bool IsCaptured(string exe) => _sources.Values.Any(s => s.Exe == exe);

    private Source Add(int pid, string exe, float volume)
    {
        var cap = AppLoopbackCapture.Start(pid);
        var buf = new BufferedWaveProvider(cap.Format) { ReadFully = true, DiscardOnBufferOverflow = true, BufferDuration = TimeSpan.FromMilliseconds(500) };
        cap.Data += (b, n) => buf.AddSamples(b, 0, n);
        ISampleProvider sp = buf.ToSampleProvider();
        if (sp.WaveFormat.SampleRate != _rate) sp = new WdlResamplingSampleProvider(sp, _rate);
        var vol = new VolumeSampleProvider(sp) { Volume = volume };
        _mixer!.AddMixerInput(vol);
        return new Source { Pid = pid, Exe = exe, Cap = cap, Buffer = buf, Volume = vol, Input = vol };
    }

    private void Remove(Source s)
    {
        try { _mixer?.RemoveMixerInput(s.Input); } catch { }
        try { s.Cap.Dispose(); } catch { }
    }

    public void Dispose() => Stop();
}
