using System.Diagnostics;
using NAudio.CoreAudioApi;

namespace Soundquelle;

internal interface IMixEngine : IDisposable
{
    bool Running { get; }
    float Peak { get; }
    string? LastError { get; }
    float MasterVolume { set; }
    bool Muted { set; }
    bool Tone { set; }
    void Start(string deviceId, float masterVolume);
    void Stop();
    void Sync(IReadOnlyDictionary<string, float> wanted);
    bool IsCaptured(string exe);
}

internal sealed record DeviceInfo(string Id, string Name);

/// <summary>Abfragen an Windows (Ausgabegeraete, Programme mit Ton). Mit --demo gibt es Beispieldaten (zum Ausprobieren der Oberflaeche).</summary>
internal static class Platform
{
    public static bool Demo { get; set; }

    public static List<DeviceInfo> Devices()
    {
        if (Demo) return new() { new("d1", "CABLE Input (VB-Audio Virtual Cable)"), new("d2", "Lautsprecher (Realtek Audio)"), new("d3", "Kopfhörer (USB Headset)") };
        var list = new List<DeviceInfo>();
        using var en = new MMDeviceEnumerator();
        foreach (var d in en.EnumerateAudioEndPoints(DataFlow.Render, DeviceState.Active)) list.Add(new(d.ID, d.FriendlyName));
        return list;
    }

    public static Dictionary<int, Native.Proc> Processes() => Demo
        ? new() { [10] = new(10, 1, "spotify"), [11] = new(11, 1, "chrome"), [12] = new(12, 11, "chrome"), [13] = new(13, 1, "discord") }
        : Native.Processes();

    /// <summary>Programme mit Audiositzung; "playing" = davon spielen gerade Ton.</summary>
    public static HashSet<string> AudioApps(out HashSet<string> playing)
    {
        var apps = new HashSet<string>(); playing = new HashSet<string>();
        if (Demo) { apps.UnionWith(new[] { "spotify", "chrome", "discord" }); playing.Add("spotify"); return apps; }
        try
        {
            var all = Native.Processes();
            using var en = new MMDeviceEnumerator();
            foreach (var dev in en.EnumerateAudioEndPoints(DataFlow.Render, DeviceState.Active))
            {
                var sessions = dev.AudioSessionManager.Sessions;
                for (int i = 0; i < sessions.Count; i++)
                {
                    var s = sessions[i];
                    if (s.IsSystemSoundsSession) continue;
                    int pid = (int)s.GetProcessID;
                    if (pid == Environment.ProcessId || !all.TryGetValue(pid, out var pr)) continue;
                    apps.Add(pr.Exe);
                    if (s.State == NAudio.CoreAudioApi.Interfaces.AudioSessionState.AudioSessionStateActive) playing.Add(pr.Exe);
                }
            }
        }
        catch { /* Geraete wechseln gerade: naechste Runde */ }
        return apps;
    }

    private static readonly Dictionary<string, string> PrettyCache = new();
    public static string Pretty(string exe)
    {
        if (PrettyCache.TryGetValue(exe, out var p)) return p;
        string name = exe + ".exe";
        if (Demo) name = exe switch { "spotify" => "Spotify", "chrome" => "Google Chrome", "discord" => "Discord", _ => name };
        else
        {
            try
            {
                var desc = Process.GetProcessesByName(exe).FirstOrDefault()?.MainModule?.FileVersionInfo.FileDescription;
                if (!string.IsNullOrWhiteSpace(desc) && !desc.Equals(exe, StringComparison.OrdinalIgnoreCase)) name = desc;
            }
            catch { /* kein Zugriff (z. B. Administrator-Programm) */ }
            if (name == exe + ".exe") return name; // nicht cachen, vielleicht spaeter lesbar
        }
        return PrettyCache[exe] = name;
    }
}

/// <summary>Nur zum Ausprobieren der Oberflaeche (--demo): tut so, als wuerde Ton fliessen.</summary>
internal sealed class DemoEngine : IMixEngine
{
    private readonly HashSet<string> _on = new();
    private readonly Random _rnd = new();
    public bool Running { get; private set; }
    private volatile bool _muted;
    public float Peak => Running && !_muted && _on.Count > 0 ? (float)(0.15 + _rnd.NextDouble() * 0.5) : 0;
    public bool Muted { set => _muted = value; }
    public bool Tone { set { } }
    public string? LastError => null;
    public float MasterVolume { set { } }
    public void Start(string deviceId, float masterVolume) => Running = true;
    public void Stop() { Running = false; _on.Clear(); }
    public void Sync(IReadOnlyDictionary<string, float> wanted) { _on.Clear(); foreach (var k in wanted.Keys) if (Platform.Processes().Values.Any(p => p.Exe == k)) _on.Add(k); }
    public bool IsCaptured(string exe) => _on.Contains(exe);
    public void Dispose() { }
}
