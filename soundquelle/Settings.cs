using System.Text.Json;

namespace Soundquelle;

internal sealed class AppEntry { public bool Enabled { get; set; } public int Volume { get; set; } = 100; }

internal sealed class Settings
{
    public string? CableDevice { get; set; }
    public int MasterVolume { get; set; } = 100;
    public bool AutoStart { get; set; }
    public Dictionary<string, AppEntry> Apps { get; set; } = new();   // Schluessel: exe-Name klein, ohne ".exe"

    private static string FilePath => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Soundquelle", "settings.json");

    public static Settings Load()
    {
        try { return JsonSerializer.Deserialize<Settings>(File.ReadAllText(FilePath)) ?? new Settings(); }
        catch { return new Settings(); }
    }
    public void Save()
    {
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(FilePath)!);
            File.WriteAllText(FilePath, JsonSerializer.Serialize(this, new JsonSerializerOptions { WriteIndented = true }));
        }
        catch { /* Einstellungen sind nicht kritisch */ }
    }
}
