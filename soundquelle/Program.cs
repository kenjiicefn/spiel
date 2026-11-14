using System.Diagnostics;
using System.Net;
using System.Reflection;
using System.Text;
using System.Text.Json;

namespace Soundquelle;

internal static class Program
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private static int Main(string[] args)
    {
        if (args.Contains("--selftest")) return SelfTest.Run();
        Platform.Demo = args.Contains("--demo") || !OperatingSystem.IsWindows();
        bool noBrowser = args.Contains("--no-browser");
        int port = 3010;
        var pa = args.FirstOrDefault(a => a.StartsWith("--port="));
        if (pa != null && int.TryParse(pa[7..], out var pp)) port = pp;

        using var mutex = new Mutex(true, "Soundquelle-SingleInstance-" + port, out bool first);
        if (!first) { Console.WriteLine("Soundquelle läuft schon (Fenster suchen) – öffne http://localhost:" + port); Open("http://localhost:" + port); return 1; }

        HttpListener? http = null;
        for (int p = port; p < port + 10; p++)
        {
            var l = new HttpListener(); l.Prefixes.Add($"http://127.0.0.1:{p}/"); l.Prefixes.Add($"http://localhost:{p}/");
            try { l.Start(); http = l; port = p; break; } catch (HttpListenerException) { l.Close(); }
        }
        if (http == null) { Console.WriteLine("Kein freier Port gefunden."); return 2; }

        using var svc = new Service();
        string html;
        using (var st = Assembly.GetExecutingAssembly().GetManifestResourceStream("index.html")!) using (var rd = new StreamReader(st, Encoding.UTF8)) html = rd.ReadToEnd();

        Console.WriteLine("================================================");
        Console.WriteLine(" Soundquelle läuft.  Bedienung im Browser:");
        Console.WriteLine($"   http://localhost:{port}");
        if (Platform.Demo) Console.WriteLine(" (DEMO-Modus: Beispieldaten, kein echter Ton)");
        Console.WriteLine(" Dieses Fenster offen lassen. Beenden: Fenster schließen.");
        Console.WriteLine("================================================");
        if (!noBrowser) Open($"http://localhost:{port}");

        string[] okHosts = { $"localhost:{port}", $"127.0.0.1:{port}" };
        while (true)
        {
            HttpListenerContext ctx;
            try { ctx = http.GetContext(); } catch { break; }
            _ = Task.Run(() => Handle(ctx, svc, html, okHosts));
        }
        return 0;
    }

    private static void Open(string url) { try { Process.Start(new ProcessStartInfo(url) { UseShellExecute = true }); } catch { } }

    private static void Handle(HttpListenerContext ctx, Service svc, string html, string[] okHosts)
    {
        var req = ctx.Request; var res = ctx.Response;
        try
        {
            // Schutz: nur Aufrufe von der eigenen Seite (gegen fremde Webseiten / DNS-Rebinding)
            if (!okHosts.Contains(req.Headers["Host"] ?? "")) { Send(res, 403, "text/plain", "verboten"); return; }
            var path = req.Url!.AbsolutePath;
            if (req.HttpMethod == "GET" && path == "/") { Send(res, 200, "text/html; charset=utf-8", html); return; }
            if (req.HttpMethod == "GET" && path == "/api/state") { SendJson(res, svc.State()); return; }
            if (req.HttpMethod == "POST" && req.Headers["X-Soundquelle"] == "1" && path.StartsWith("/api/"))
            {
                JsonElement b = default;
                if (req.HasEntityBody) { using var rd = new StreamReader(req.InputStream, Encoding.UTF8); var txt = rd.ReadToEnd(); if (txt.Length > 0) b = JsonDocument.Parse(txt).RootElement; }
                string? S(string k) => b.ValueKind == JsonValueKind.Object && b.TryGetProperty(k, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;
                int? I(string k) => b.ValueKind == JsonValueKind.Object && b.TryGetProperty(k, out var v) && v.ValueKind == JsonValueKind.Number ? v.GetInt32() : null;
                bool? B(string k) => b.ValueKind == JsonValueKind.Object && b.TryGetProperty(k, out var v) && (v.ValueKind is JsonValueKind.True or JsonValueKind.False) ? v.GetBoolean() : null;
                string? err = null;
                switch (path)
                {
                    case "/api/start": err = svc.Start(); break;
                    case "/api/stop": svc.Stop(); break;
                    case "/api/device": err = svc.SetDevice(S("name") ?? ""); break;
                    case "/api/master": svc.SetMaster(I("value") ?? 100); break;
                    case "/api/mute": svc.SetMuted(B("value")); break;
                    case "/api/keepalive": svc.SetKeepAlive(B("enabled"), I("intervalSec"), I("pulseSec"), B("tone")); break;
                    case "/api/autostart": svc.SetAutoStart(B("value") ?? false); break;
                    case "/api/app": svc.SetApp(S("exe") ?? "", B("enabled"), I("volume")); break;
                    case "/api/add": svc.AddApp(S("exe") ?? ""); break;
                    case "/api/remove": svc.RemoveApp(S("exe") ?? ""); break;
                    default: Send(res, 404, "text/plain", "nicht gefunden"); return;
                }
                SendJson(res, new { ok = err == null, error = err });
                return;
            }
            Send(res, 404, "text/plain", "nicht gefunden");
        }
        catch (Exception ex) { try { Send(res, 500, "text/plain", ex.Message); } catch { } }
    }

    private static void SendJson(HttpListenerResponse res, object o) => Send(res, 200, "application/json; charset=utf-8", JsonSerializer.Serialize(o, Json));
    private static void Send(HttpListenerResponse res, int code, string type, string body)
    {
        var bytes = Encoding.UTF8.GetBytes(body);
        res.StatusCode = code; res.ContentType = type; res.ContentLength64 = bytes.Length;
        res.Headers["Cache-Control"] = "no-store";
        res.OutputStream.Write(bytes, 0, bytes.Length); res.Close();
    }
}
