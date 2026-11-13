using System.Runtime.InteropServices;
using NAudio.Wave;
using static Soundquelle.Native;

namespace Soundquelle;

/// <summary>
/// Nimmt den Ton eines einzelnen Programms (inkl. Unterprozessen) ab, ohne dass es leiser wird oder umgeleitet werden muss.
/// Benoetigt Windows 10 ab Version 2004 (Build 19041; Microsoft nennt offiziell 20348+) oder Windows 11.
/// </summary>
internal sealed class AppLoopbackCapture : IDisposable
{
    public WaveFormat Format { get; private set; } = new WaveFormat(44100, 16, 2);
    public event Action<byte[], int>? Data;
    public int Pid { get; }

    private IAudioClient? _client;
    private IAudioCaptureClient? _capture;
    private EventWaitHandle? _event;
    private Thread? _thread;
    private volatile bool _stop;

    private AppLoopbackCapture(int pid) { Pid = pid; }

    // Formate, die wir der Reihe nach probieren (das erste ist das aus Microsofts Beispiel)
    private static readonly (ushort tag, int rate, ushort bits)[] Candidates = { (1, 44100, 16), (3, 48000, 32) };

    public static AppLoopbackCapture Start(int pid)
    {
        var cap = new AppLoopbackCapture(pid);
        Exception? last = null;
        foreach (var c in Candidates)
        {
            try { cap.TryStart(c.tag, c.rate, c.bits); return cap; }
            catch (Exception ex) { last = ex; cap.Cleanup(); }
        }
        throw new InvalidOperationException("Tonabgriff nicht moeglich: " + (last?.Message ?? "unbekannt"), last);
    }

    private void TryStart(ushort tag, int rate, ushort bits)
    {
        _client = Activate(Pid);
        var wf = new WaveFormatEx { wFormatTag = tag, nChannels = 2, nSamplesPerSec = (uint)rate, wBitsPerSample = bits };
        wf.nBlockAlign = (ushort)(wf.nChannels * bits / 8);
        wf.nAvgBytesPerSec = wf.nSamplesPerSec * wf.nBlockAlign;
        IntPtr pf = Marshal.AllocHGlobal(Marshal.SizeOf<WaveFormatEx>());
        try
        {
            Marshal.StructureToPtr(wf, pf, false);
            // LOOPBACK | EVENTCALLBACK | NOPERSIST | AUTOCONVERTPCM | SRC_DEFAULT_QUALITY
            const uint flags = 0x00020000 | 0x00040000 | 0x00080000 | 0x80000000 | 0x08000000;
            Check(_client.Initialize(0 /*shared*/, flags, 2_000_000, 0, pf, IntPtr.Zero), "Initialize");
        }
        finally { Marshal.FreeHGlobal(pf); }

        _event = new EventWaitHandle(false, EventResetMode.AutoReset);
        Check(_client.SetEventHandle(_event.SafeWaitHandle.DangerousGetHandle()), "SetEventHandle");
        var iid = typeof(IAudioCaptureClient).GUID;
        Check(_client.GetService(ref iid, out var svc), "GetService");
        _capture = (IAudioCaptureClient)svc;
        Format = tag == 3 ? WaveFormat.CreateIeeeFloatWaveFormat(rate, 2) : new WaveFormat(rate, bits, 2);
        Check(_client.Start(), "Start");

        _thread = new Thread(Loop) { IsBackground = true, Name = "Loopback " + Pid };
        _thread.Start();
    }

    private void Loop()
    {
        var buf = new byte[65536];
        int align = Format.BlockAlign;
        try
        {
            while (!_stop)
            {
                if (!_event!.WaitOne(250)) continue;
                while (!_stop)
                {
                    if (_capture!.GetNextPacketSize(out uint n) < 0 || n == 0) break;
                    if (_capture.GetBuffer(out IntPtr p, out uint frames, out uint flags, out _, out _) < 0) break;
                    int bytes = (int)frames * align;
                    if (bytes > buf.Length) buf = new byte[bytes];
                    if ((flags & 0x2) != 0) Array.Clear(buf, 0, bytes);   // AUDCLNT_BUFFERFLAGS_SILENT
                    else Marshal.Copy(p, buf, 0, bytes);
                    _capture.ReleaseBuffer(frames);
                    Data?.Invoke(buf, bytes);
                }
            }
        }
        catch { /* Programm beendet oder Geraet weg: Ende */ }
    }

    private static IAudioClient Activate(int pid)
    {
        var p = new AudioClientActivationParams { ActivationType = 1, TargetProcessId = (uint)pid, ProcessLoopbackMode = 0 };
        int size = Marshal.SizeOf<AudioClientActivationParams>();
        IntPtr blob = Marshal.AllocHGlobal(size);
        IntPtr pv = Marshal.AllocHGlobal(24);          // PROPVARIANT (x64)
        try
        {
            Marshal.StructureToPtr(p, blob, false);
            for (int i = 0; i < 24; i += 8) Marshal.WriteInt64(pv, i, 0);
            Marshal.WriteInt16(pv, 0, 65);              // VT_BLOB
            Marshal.WriteInt32(pv, 8, size);            // cbSize
            Marshal.WriteIntPtr(pv, 16, blob);          // pBlobData
            var handler = new ActivationHandler();
            ActivateAudioInterfaceAsync("VAD\\Process_Loopback", typeof(IAudioClient).GUID, pv, handler, out var op);
            if (!handler.Done.Wait(5000)) throw new TimeoutException("Windows hat nicht geantwortet");
            op.GetActivateResult(out int hr, out object o);
            if (hr < 0) throw new COMException("Aktivierung fehlgeschlagen", hr);
            return (IAudioClient)o;
        }
        finally { Marshal.FreeHGlobal(blob); Marshal.FreeHGlobal(pv); }
    }

    private static void Check(int hr, string what)
    {
        if (hr < 0) throw new COMException($"{what} fehlgeschlagen (0x{hr:X8})", hr);
    }

    private void Cleanup()
    {
        _stop = true;
        try { _client?.Stop(); } catch { }
        _thread?.Join(500);
        _thread = null;
        if (_capture != null) { try { Marshal.ReleaseComObject(_capture); } catch { } _capture = null; }
        if (_client != null) { try { Marshal.ReleaseComObject(_client); } catch { } _client = null; }
        _event?.Dispose(); _event = null;
        _stop = false;
    }

    public void Dispose() { Data = null; Cleanup(); _stop = true; }
}
