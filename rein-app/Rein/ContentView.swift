import SwiftUI
import FamilyControls

struct ContentView: View {
    @EnvironmentObject var sperre: Sperre
    var body: some View {
        NavigationStack {
            if sperre.istAktiv { AktivView() } else { EinrichtenView() }
        }
        .alert("Fehler", isPresented: Binding(get: { sperre.fehler != nil },
                                              set: { if !$0 { sperre.fehler = nil } })) {
            Button("OK", role: .cancel) {}
        } message: { Text(sperre.fehler ?? "") }
    }
}

// MARK: - Vor der Aktivierung

struct EinrichtenView: View {
    @EnvironmentObject var sperre: Sperre
    @State private var pickerOffen = false
    @State private var bestaetigung = ""
    private let satz = "Ich will frei sein"

    var body: some View {
        Form {
            Section {
                Label("Alle Porno-Seiten (Apple-Filter)", systemImage: "eye.slash")
                Label("\(Sperrliste.kiChatbots.count) KI-Chatbot-Seiten", systemImage: "bubble.left.and.exclamationmark.bubble.right")
                Label("Privates Surfen in Safari", systemImage: "hand.raised")
                Label("Apps löschen (damit die Sperre bleibt)", systemImage: "trash.slash")
            } header: { Text("Wird gesperrt") }

            Section {
                Label("Claude, ChatGPT, Gemini", systemImage: "checkmark.seal")
            } header: { Text("Bleibt erlaubt") }

            Section {
                Button("Apps & Seiten auswählen …") { pickerOffen = true }
                let n = sperre.auswahl.applicationTokens.count + sperre.auswahl.categoryTokens.count
                    + sperre.auswahl.webDomainTokens.count
                Text(n == 0 ? "Nichts ausgewählt" : "\(n) ausgewählt").foregroundStyle(.secondary)
            } header: { Text("Zusätzlich sperren") } footer: {
                Text("Wähle hier KI-Chat-Apps (Character AI, Talkie, Chai, Replika …), Reddit, X, Telegram – alles, was dich triggert.")
            }

            Section {
                TextField("Tippe: \(satz)", text: $bestaetigung)
                    .autocorrectionDisabled()
                Button(role: .destructive) {
                    Task { await sperre.aktivieren() }
                } label: {
                    Text("Für immer aktivieren").frame(maxWidth: .infinity).bold()
                }
                .disabled(bestaetigung.trimmingCharacters(in: .whitespaces) != satz)
            } footer: {
                Text("Es gibt danach in der App keinen Aus-Knopf.")
            }
        }
        .navigationTitle("Rein")
        .familyActivityPicker(isPresented: $pickerOffen, selection: $sperre.auswahl)
    }
}

// MARK: - Nach der Aktivierung

struct AktivView: View {
    @EnvironmentObject var sperre: Sperre

    var body: some View {
        TimelineView(.periodic(from: .now, by: 60)) { kontext in
            VStack(spacing: 24) {
                Image(systemName: "lock.shield.fill")
                    .font(.system(size: 80)).foregroundStyle(.green)
                Text("Sperre aktiv").font(.largeTitle.bold())
                if let seit = sperre.aktivSeit {
                    let tage = Calendar.current.dateComponents([.day], from: seit, to: kontext.date).day ?? 0
                    Text("\(tage)").font(.system(size: 72, weight: .heavy, design: .rounded))
                    Text(tage == 1 ? "Tag stark" : "Tage stark").foregroundStyle(.secondary)
                }
                Text(tipp(for: kontext.date))
                    .multilineTextAlignment(.center).padding().background(.thinMaterial)
                    .clipShape(RoundedRectangle(cornerRadius: 16))
            }
            .padding()
        }
        .navigationTitle("Rein")
    }

    private func tipp(for datum: Date) -> String {
        let tipps = [
            "Drang? Steh auf, geh raus, 20 Liegestütze. Der Drang ist nach ~15 Minuten weg.",
            "Handy nachts nicht mit ins Bett nehmen.",
            "Langeweile und Stress sind die größten Trigger – hab einen Plan B.",
            "Ein Rückfall ist kein Neustart bei null. Weitermachen zählt.",
            "Erzähl einem Freund davon – Geheimnisse machen es schwerer.",
            "Kalt duschen, Sport, Leute treffen: Energie umleiten.",
        ]
        let tag = Calendar.current.ordinality(of: .day, in: .era, for: datum) ?? 0
        return tipps[tag % tipps.count]
    }
}
