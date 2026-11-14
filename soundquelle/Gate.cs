using NAudio.Wave;

namespace Soundquelle;

/// <summary>Stumm-Schalter mit kurzer Blende (~30 ms), damit es beim Stummschalten nicht knackt.</summary>
internal sealed class GateProvider : ISampleProvider
{
    private readonly ISampleProvider _src;
    private readonly float _step;
    private float _cur = 1f;
    private volatile bool _open = true;

    public GateProvider(ISampleProvider src, double fadeMs = 30)
    {
        _src = src;
        _step = (float)(1.0 / (src.WaveFormat.SampleRate * fadeMs / 1000.0));
    }

    public WaveFormat WaveFormat => _src.WaveFormat;
    public bool Open { get => _open; set => _open = value; }

    public int Read(float[] buffer, int offset, int count)
    {
        int n = _src.Read(buffer, offset, count);
        int ch = WaveFormat.Channels;
        float target = _open ? 1f : 0f;
        if (_cur == target && target == 1f) return n;   // offen: nichts zu tun
        for (int i = 0; i < n; i += ch)
        {
            if (_cur < target) _cur = Math.Min(target, _cur + _step);
            else if (_cur > target) _cur = Math.Max(target, _cur - _step);
            for (int c = 0; c < ch && i + c < n; c++) buffer[offset + i + c] *= _cur;
        }
        return n;
    }
}
