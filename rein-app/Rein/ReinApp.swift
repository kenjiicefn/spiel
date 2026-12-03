import SwiftUI

@main
struct ReinApp: App {
    @StateObject private var sperre = Sperre()

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(sperre)
                .task { sperre.beimStartErneuern() }
        }
    }
}
