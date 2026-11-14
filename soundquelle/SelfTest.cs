using NAudio.Wave;
using NAudio.Wave.SampleProviders;

namespace Soundquelle;

/// <summary>Soundquelle.exe --selftest : prueft Stumm-Schalter und Signalton ohne Audiogeraet.</summary>
internal static class SelfTest
{
    public static int Run()
    {
        int fail = 0;
        void Check(bool ok, string what) { Console.WriteLine((ok ? "OK    " : "FEHLER ") + what); if (!ok) fail++; }
        const int rate = 48000;
        var fmt = WaveFormat.CreateIeeeFloatWaveFormat(rate, 2);
        var src = new SignalGenerator(rate, 2) { Frequency = 1000, Gain = 0.5, Type = SignalGeneratorType.Sin };
        var gate = new GateProvider(src);
        var buf = new float[rate / 2 * 2]; // 0,5 s

        float Peak(float[] b, int from, int to) { float m = 0; for (int i = from; i < to; i++) m = Math.Max(m, Math.Abs(b[i])); return m; }
        gate.Read(buf, 0, buf.Length);
        Check(Peak(buf, 0, buf.Length) > 0.4f, "offen: Ton kommt durch");

        gate.Open = false;
        gate.Read(buf, 0, buf.Length);
        Check(Peak(buf, buf.Length - 2000, buf.Length) == 0f, "stumm: nach der Blende absolut still");
        float maxJump = 0; for (int i = 2; i < buf.Length; i += 2) maxJump = Math.Max(maxJump, Math.Abs(buf[i] - buf[i - 2]));
        Check(maxJump < 0.1f, $"stumm: weiche Blende, kein Knacken (groesster Sprung {maxJump:0.000})");

        gate.Open = true;
        gate.Read(buf, 0, buf.Length);
        Check(Peak(buf, buf.Length - 2000, buf.Length) > 0.4f, "wieder offen: Ton ist zurueck");

        // Stumm + leiser Signalton auf dem Endmixer: Signalton muss durchkommen, Programmton nicht
        gate.Open = false;
        var final = new MixingSampleProvider(fmt) { ReadFully = true };
        final.AddMixerInput(gate);
        final.Read(buf, 0, buf.Length);                         // einschwingen
        var tone = new SignalGenerator(rate, 2) { Frequency = 1000, Gain = 0.004, Type = SignalGeneratorType.Sin };
        final.AddMixerInput(tone);
        final.Read(buf, 0, buf.Length);
        float p = Peak(buf, 0, buf.Length);
        Check(p > 0.002f && p < 0.01f, $"stumm + Signalton: nur der leise Ton ist da (Pegel {p:0.0000})");
        final.RemoveMixerInput(tone);
        final.Read(buf, 0, buf.Length);
        Check(Peak(buf, 0, buf.Length) == 0f, "Signalton entfernt: wieder absolut still");

        Console.WriteLine(fail == 0 ? "Alle Selbsttests bestanden." : $"{fail} Selbsttest(s) fehlgeschlagen.");
        return fail == 0 ? 0 : 1;
    }
}
