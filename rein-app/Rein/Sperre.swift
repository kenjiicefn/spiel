import Foundation
import FamilyControls
import ManagedSettings

@MainActor
final class Sperre: ObservableObject {
    private let store = ManagedSettingsStore()
    private let defaults = UserDefaults.standard

    @Published private(set) var istAktiv: Bool
    @Published private(set) var aktivSeit: Date?
    @Published var auswahl = FamilyActivitySelection()
    @Published var fehler: String?

    init() {
        istAktiv = defaults.bool(forKey: "aktiv")
        aktivSeit = defaults.object(forKey: "aktivSeit") as? Date
        if let data = defaults.data(forKey: "auswahl"),
           let gespeichert = try? JSONDecoder().decode(FamilyActivitySelection.self, from: data) {
            auswahl = gespeichert
        }
    }

    /// Screen-Time-Berechtigung (Face ID / Code) einholen.
    func berechtigen() async -> Bool {
        do {
            try await AuthorizationCenter.shared.requestAuthorization(for: .individual)
            return true
        } catch {
            fehler = "Keine Bildschirmzeit-Berechtigung: \(error.localizedDescription)"
            return false
        }
    }

    /// EINMALIG – es gibt in der App keinen Weg zurueck.
    func aktivieren() async {
        guard await berechtigen() else { return }
        if let data = try? JSONEncoder().encode(auswahl) {
            defaults.set(data, forKey: "auswahl")
        }
        anwenden()
        istAktiv = true
        aktivSeit = Date()
        defaults.set(true, forKey: "aktiv")
        defaults.set(aktivSeit, forKey: "aktivSeit")
    }

    /// Bei jedem Start erneut setzen, falls iOS etwas zurueckgesetzt hat.
    func beimStartErneuern() {
        if istAktiv { anwenden() }
    }

    private func anwenden() {
        let gesperrt = Set(Sperrliste.gesperrt.map { WebDomain(domain: $0) })
        let erlaubt = Set(Sperrliste.erlaubt.map { WebDomain(domain: $0) })

        // 1) Apples Erwachsenen-Filter + eigene Liste (Safari & alle WebKit-Browser).
        //    Schaltet ausserdem privates Surfen in Safari ab.
        store.webContent.blockedByFilter = .auto(gesperrt, except: erlaubt)

        // 2) Vom Nutzer ausgewaehlte Apps (z. B. Character AI, Talkie, Chai, Reddit).
        store.shield.applications = auswahl.applicationTokens.isEmpty ? nil : auswahl.applicationTokens
        store.shield.applicationCategories = auswahl.categoryTokens.isEmpty
            ? nil : .specific(auswahl.categoryTokens)
        store.shield.webDomains = auswahl.webDomainTokens.isEmpty ? nil : auswahl.webDomainTokens

        // 3) Explizite Inhalte in Musik/Podcasts/Buechern aus.
        store.media.denyExplicitContent = true

        // 4) Apps (auch diese hier) koennen nicht mehr geloescht werden –
        //    sonst waere die Sperre mit einem Fingertipp weg.
        store.application.denyAppRemoval = true
    }
}
