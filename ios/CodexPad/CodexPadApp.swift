import SwiftUI

@MainActor
@main
struct CodexPadApp: App {
    @StateObject private var hostStore = HostStore()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(hostStore)
                .onOpenURL { url in
                    hostStore.handleOpenURL(url)
                }
        }
    }
}
