// PowerShell-Hilfsprogramme (reiner ASCII-Text, keine Abhaengigkeiten, deshalb direkt testbar).

/** Mikrofon: list | get <id> | set <id> 0|1 */
export const PS_SCRIPT = String.raw`$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IAudioEndpointVolumeX {
  int f1(); int f2(); int f3(); int f4(); int f5(); int f6(); int f7(); int f8(); int f9(); int f10(); int f11();
  [PreserveSig] int SetMute([MarshalAs(UnmanagedType.Bool)] bool mute, IntPtr ctx);
  [PreserveSig] int GetMute([MarshalAs(UnmanagedType.Bool)] out bool mute);
}
[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IMMDeviceX {
  [PreserveSig] int Activate(ref Guid iid, int clsCtx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o);
  [PreserveSig] int OpenPropertyStore(int access, out IntPtr ps);
  [PreserveSig] int GetId([MarshalAs(UnmanagedType.LPWStr)] out string id);
  [PreserveSig] int GetState(out int state);
}
[Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IMMDeviceCollectionX {
  [PreserveSig] int GetCount(out uint n);
  [PreserveSig] int Item(uint i, out IMMDeviceX d);
}
[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IMMDeviceEnumeratorX {
  [PreserveSig] int EnumAudioEndpoints(int flow, int mask, out IMMDeviceCollectionX c);
  [PreserveSig] int GetDefaultAudioEndpoint(int flow, int role, out IMMDeviceX d);
  [PreserveSig] int GetDevice([MarshalAs(UnmanagedType.LPWStr)] string id, out IMMDeviceX d);
  [PreserveSig] int RegisterEndpointNotificationCallback(IntPtr p);
  [PreserveSig] int UnregisterEndpointNotificationCallback(IntPtr p);
}
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] public class MMDeviceEnumeratorX { }
public static class Mic {
  static IMMDeviceEnumeratorX En() { return (IMMDeviceEnumeratorX)(new MMDeviceEnumeratorX()); }
  static void Chk(int hr) { if (hr != 0) Marshal.ThrowExceptionForHR(hr); }
  static IMMDeviceX Dev(string id) {
    IMMDeviceX d;
    if (id == "default") Chk(En().GetDefaultAudioEndpoint(1, 0, out d)); else Chk(En().GetDevice(id, out d));
    return d;
  }
  static IAudioEndpointVolumeX Vol(IMMDeviceX d) {
    Guid iid = typeof(IAudioEndpointVolumeX).GUID; object o;
    Chk(d.Activate(ref iid, 23, IntPtr.Zero, out o));
    return (IAudioEndpointVolumeX)o;
  }
  public static bool GetMuted(string id) { bool m; Chk(Vol(Dev(id)).GetMute(out m)); return m; }
  public static void SetMuted(string id, bool m) { Chk(Vol(Dev(id)).SetMute(m, IntPtr.Zero)); }
  public static string DefaultId() { string id; Chk(Dev("default").GetId(out id)); return id; }
  public static string[] Ids() {
    IMMDeviceCollectionX c; Chk(En().EnumAudioEndpoints(1, 1, out c));
    uint n; Chk(c.GetCount(out n));
    string[] r = new string[n];
    for (uint i = 0; i < n; i++) { IMMDeviceX d; Chk(c.Item(i, out d)); string id; Chk(d.GetId(out id)); r[i] = id; }
    return r;
  }
}
'@
function Get-MicName($id) {
  try {
    $g = ($id -split '\.')[-1]
    $p = Get-ItemProperty -Path ('HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\MMDevices\Audio\Capture\' + $g + '\Properties')
    $d = $p.PSObject.Properties['{a45c254e-df1c-4efd-8020-67d146a850e0},2'].Value
    $i = $p.PSObject.Properties['{b3f8fa53-0004-438e-9003-51a46e139bfc},6'].Value
    if ($d -and $i) { return ($d + ' (' + $i + ')') }
    if ($d) { return [string]$d }
  } catch { }
  return $id
}
Write-Output '{"ready":true}'
while (($line = [Console]::In.ReadLine()) -ne $null) {
  try {
    $p = $line.Trim().Split(' ')
    if ($p[0] -eq 'list') {
      $def = [Mic]::DefaultId()
      $out = @()
      foreach ($i in [Mic]::Ids()) { $out += [pscustomobject]@{ id = $i; name = (Get-MicName $i); isDefault = ($i -eq $def) } }
      Write-Output (ConvertTo-Json -Compress -InputObject @($out))
    } elseif ($p[0] -eq 'get') {
      if ([Mic]::GetMuted($p[1])) { Write-Output '{"muted":true}' } else { Write-Output '{"muted":false}' }
    } elseif ($p[0] -eq 'set') {
      [Mic]::SetMuted($p[1], ($p[2] -eq '1'))
      Write-Output '{"ok":true}'
    } else {
      Write-Output '{"error":"unbekannter Befehl"}'
    }
  } catch {
    Write-Output (ConvertTo-Json -Compress -InputObject @{ error = $_.Exception.Message })
  }
}
`;

/** Saetze: devices | play<TAB>geraet<TAB>datei | rec_start | rec_stop<TAB>datei */
export const CLIP_PS_SCRIPT = String.raw`param([string]$LibDir)
$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$dll = Join-Path $LibDir 'NLayer.dll'
$haveMp3 = Test-Path $dll
$core = @'
using System;
using System.IO;
using System.Text;
using System.Threading;
using System.Runtime.InteropServices;
[StructLayout(LayoutKind.Sequential, Pack = 1)]
public struct WAVEFORMATEX { public ushort wFormatTag; public ushort nChannels; public uint nSamplesPerSec; public uint nAvgBytesPerSec; public ushort nBlockAlign; public ushort wBitsPerSample; public ushort cbSize; }
[StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
public struct WAVEOUTCAPS { public ushort wMid; public ushort wPid; public uint vDriverVersion; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string szPname; public uint dwFormats; public ushort wChannels; public ushort wReserved1; public uint dwSupport; }
public static class Clip {
  [DllImport("winmm.dll", CharSet = CharSet.Unicode)] static extern int mciSendString(string cmd, StringBuilder ret, int retLen, IntPtr cb);
  [DllImport("winmm.dll", CharSet = CharSet.Unicode)] static extern bool mciGetErrorString(int err, StringBuilder buf, int len);
  [DllImport("winmm.dll")] static extern int waveOutGetNumDevs();
  [DllImport("winmm.dll", CharSet = CharSet.Unicode)] static extern int waveOutGetDevCaps(IntPtr id, ref WAVEOUTCAPS caps, int size);
  [DllImport("winmm.dll")] static extern int waveOutOpen(out IntPtr h, IntPtr id, ref WAVEFORMATEX fmt, IntPtr cb, IntPtr inst, int flags);
  [DllImport("winmm.dll")] static extern int waveOutPrepareHeader(IntPtr h, IntPtr hdr, int size);
  [DllImport("winmm.dll")] static extern int waveOutWrite(IntPtr h, IntPtr hdr, int size);
  [DllImport("winmm.dll")] static extern int waveOutUnprepareHeader(IntPtr h, IntPtr hdr, int size);
  [DllImport("winmm.dll")] static extern int waveOutReset(IntPtr h);
  [DllImport("winmm.dll")] static extern int waveOutClose(IntPtr h);

  static void Mci(string cmd, bool ignore) {
    StringBuilder sb = new StringBuilder(256);
    int e = mciSendString(cmd, sb, 256, IntPtr.Zero);
    if (e != 0 && !ignore) { StringBuilder m = new StringBuilder(256); mciGetErrorString(e, m, 256); throw new Exception("Aufnahme: " + m.ToString()); }
  }
  public static void RecStart() {
    Mci("close rec", true);
    try {
      Mci("open new type waveaudio alias rec", false);
      Mci("set rec time format ms", false);
      Mci("set rec bitspersample 16", false);
      Mci("set rec samplespersec 44100", false);
      Mci("set rec channels 1", false);
      Mci("set rec alignment 2", false);
      Mci("set rec bytespersec 88200", false);
      Mci("record rec", false);
    } catch { Mci("close rec", true); throw; }
  }
  public static void RecStop(string path) {
    try { Mci("stop rec", false); Mci("save rec \"" + path + "\" wait", false); }
    finally { Mci("close rec", true); }
  }

  public static string[] Names() {
    int n = waveOutGetNumDevs(); string[] r = new string[n];
    for (int i = 0; i < n; i++) { WAVEOUTCAPS c = new WAVEOUTCAPS(); waveOutGetDevCaps(new IntPtr(i), ref c, Marshal.SizeOf(typeof(WAVEOUTCAPS))); r[i] = c.szPname; }
    return r;
  }
  static IntPtr FindDev(string name) {
    if (string.IsNullOrEmpty(name) || name == "default") return new IntPtr(-1);
    string[] n = Names();
    for (int i = 0; i < n.Length; i++) if (n[i] == name) return new IntPtr(i);
    for (int i = 0; i < n.Length; i++) if (n[i].Length > 0 && (n[i].StartsWith(name) || name.StartsWith(n[i]))) return new IntPtr(i);
    return new IntPtr(-1);
  }

  /// Liest WAV (PCM) oder MP3 und liefert rohe 16-Bit-PCM-Daten plus Format.
  public static byte[] Load(string path, out WAVEFORMATEX f) {
    f = new WAVEFORMATEX();
    if (path.EndsWith(".mp3", StringComparison.OrdinalIgnoreCase)) {
      int rate, ch; byte[] pcm = Mp3Decoder.Decode(path, out rate, out ch);
      if (pcm.Length == 0) throw new Exception("MP3 ist leer oder nicht lesbar");
      f.wFormatTag = 1; f.nChannels = (ushort)ch; f.nSamplesPerSec = (uint)rate; f.wBitsPerSample = 16;
      f.nBlockAlign = (ushort)(ch * 2); f.nAvgBytesPerSec = (uint)(rate * ch * 2); f.cbSize = 0;
      return pcm;
    }
    byte[] b = File.ReadAllBytes(path);
    if (b.Length < 44 || Encoding.ASCII.GetString(b, 0, 4) != "RIFF" || Encoding.ASCII.GetString(b, 8, 4) != "WAVE") throw new Exception("keine gueltige WAV-Datei");
    bool haveFmt = false; int dataOff = -1, dataLen = 0, pos = 12;
    while (pos + 8 <= b.Length) {
      string id = Encoding.ASCII.GetString(b, pos, 4); int len = BitConverter.ToInt32(b, pos + 4); int body = pos + 8;
      if (id == "fmt ") {
        f.wFormatTag = BitConverter.ToUInt16(b, body); f.nChannels = BitConverter.ToUInt16(b, body + 2); f.nSamplesPerSec = BitConverter.ToUInt32(b, body + 4);
        f.nAvgBytesPerSec = BitConverter.ToUInt32(b, body + 8); f.nBlockAlign = BitConverter.ToUInt16(b, body + 12); f.wBitsPerSample = BitConverter.ToUInt16(b, body + 14); f.cbSize = 0; haveFmt = true;
      } else if (id == "data") { dataOff = body; dataLen = Math.Min(len, b.Length - body); break; }
      pos = body + len + (len & 1);
    }
    if (!haveFmt || dataOff < 0 || dataLen <= 0) throw new Exception("WAV-Datei ist leer oder beschaedigt");
    if (f.wFormatTag != 1) throw new Exception("nur unkomprimierte WAV-Dateien (PCM) werden unterstuetzt");
    byte[] data = new byte[dataLen]; Buffer.BlockCopy(b, dataOff, data, 0, dataLen);
    return data;
  }

  public static void Play(string device, string path) {
    WAVEFORMATEX f; byte[] pcm = Load(path, out f); int dataLen = pcm.Length;
    IntPtr h; int r = waveOutOpen(out h, FindDev(device), ref f, IntPtr.Zero, IntPtr.Zero, 0);
    if (r != 0) throw new Exception("Ausgabegeraet nicht ladbar (Fehler " + r + ")");
    IntPtr data = Marshal.AllocHGlobal(dataLen); Marshal.Copy(pcm, 0, data, dataLen);
    IntPtr hdr = Marshal.AllocHGlobal(48); for (int i = 0; i < 48; i += 8) Marshal.WriteInt64(hdr, i, 0);
    Marshal.WriteIntPtr(hdr, 0, data); Marshal.WriteInt32(hdr, 8, dataLen);
    bool prepared = false;
    try {
      if (waveOutPrepareHeader(h, hdr, 48) != 0) throw new Exception("Wiedergabe nicht vorbereitbar");
      prepared = true;
      if (waveOutWrite(h, hdr, 48) != 0) throw new Exception("Wiedergabe fehlgeschlagen");
      DateTime end = DateTime.UtcNow.AddSeconds((double)dataLen / Math.Max(1, f.nAvgBytesPerSec) + 3);
      while ((Marshal.ReadInt32(hdr, 24) & 1) == 0 && DateTime.UtcNow < end) Thread.Sleep(40);
    } finally {
      waveOutReset(h);
      if (prepared) waveOutUnprepareHeader(h, hdr, 48);
      waveOutClose(h); Marshal.FreeHGlobal(hdr); Marshal.FreeHGlobal(data);
    }
  }
}
'@
$mp3Real = @'
public static class Mp3Decoder {
  public static string Dll;
  public static byte[] Decode(string path, out int rate, out int channels) {
    System.Reflection.Assembly asm = System.Reflection.Assembly.LoadFrom(Dll);
    Type t = asm.GetType("NLayer.MpegFile", true);
    object f = Activator.CreateInstance(t, new object[] { path });
    try {
      rate = Convert.ToInt32(t.GetProperty("SampleRate").GetValue(f, null));
      channels = Convert.ToInt32(t.GetProperty("Channels").GetValue(f, null));
      System.Reflection.MethodInfo read = t.GetMethod("ReadSamples", new Type[] { typeof(float[]), typeof(int), typeof(int) });
      float[] buf = new float[8192];
      MemoryStream ms = new MemoryStream();
      while (true) {
        int n = (int)read.Invoke(f, new object[] { buf, 0, buf.Length });
        if (n <= 0) break;
        for (int i = 0; i < n; i++) {
          float v = buf[i]; if (v > 1f) v = 1f; if (v < -1f) v = -1f;
          short s = (short)(v * 32767f);
          ms.WriteByte((byte)(s & 0xff)); ms.WriteByte((byte)((s >> 8) & 0xff));
        }
      }
      return ms.ToArray();
    } finally { IDisposable d = f as IDisposable; if (d != null) d.Dispose(); }
  }
}
'@
$mp3Stub = @'
public static class Mp3Decoder {
  public static string Dll;
  public static byte[] Decode(string path, out int rate, out int channels) { throw new Exception("MP3 nicht verfuegbar (NLayer.dll fehlt)"); }
}
'@
if ($haveMp3) { Add-Type -TypeDefinition ($core + $mp3Real) } else { Add-Type -TypeDefinition ($core + $mp3Stub) }
[Mp3Decoder]::Dll = $dll
Write-Output '{"ready":true}'
while (($line = [Console]::In.ReadLine()) -ne $null) {
  try {
    $p = $line.TrimEnd([char]13).Split([char]9)
    if ($p[0] -eq 'devices') {
      Write-Output (ConvertTo-Json -Compress -InputObject @([Clip]::Names()))
    } elseif ($p[0] -eq 'play') {
      [Clip]::Play($p[1], $p[2])
      Write-Output '{"ok":true}'
    } elseif ($p[0] -eq 'rec_start') {
      [Clip]::RecStart()
      Write-Output '{"ok":true}'
    } elseif ($p[0] -eq 'rec_stop') {
      [Clip]::RecStop($p[1])
      Write-Output '{"ok":true}'
    } else {
      Write-Output '{"error":"unbekannter Befehl"}'
    }
  } catch {
    Write-Output (ConvertTo-Json -Compress -InputObject @{ error = $_.Exception.Message })
  }
}
`;
