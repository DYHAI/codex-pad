import SwiftUI
import UIKit

struct RootView: View {
    @EnvironmentObject private var hostStore: HostStore
    @State private var hostMenuVisible = true

    var body: some View {
        NavigationStack {
            Group {
                if hostStore.isConfigured, let url = hostStore.pairingURL {
                    CodexWebView(url: url) { visible in
                        hostMenuVisible = visible
                    }
                        .ignoresSafeArea()
                } else {
                    SetupView()
                }
            }
            .navigationTitle(hostStore.isConfigured ? hostStore.displayHost : "Codex Pad")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar(hostStore.isConfigured ? .hidden : .visible, for: .navigationBar)
            .overlay(alignment: .topTrailing) {
                if hostStore.isConfigured && hostMenuVisible {
                    hostMenu
                }
            }
        }
    }

    private var hostMenu: some View {
        Menu {
            Button {
                NotificationCenter.default.post(name: .codexPadReload, object: nil)
            } label: {
                Label("重新连接", systemImage: "arrow.clockwise")
            }
            Button(role: .destructive) {
                hostStore.disconnect()
            } label: {
                Label("更换主机", systemImage: "rectangle.portrait.and.arrow.right")
            }
        } label: {
            Image(systemName: "gearshape.fill")
                .font(.system(size: 14, weight: .semibold))
                .frame(width: 42, height: 42)
                .background(.ultraThinMaterial, in: Circle())
                .overlay(Circle().stroke(.white.opacity(0.14), lineWidth: 0.5))
                .contentShape(Circle())
        }
        .padding(.top, 10)
        .padding(.trailing, 10)
    }
}

struct SetupView: View {
    @EnvironmentObject private var hostStore: HostStore
    @State private var serverURL = ""
    @State private var token = ""
    @State private var errorMessage = ""

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 22) {
                VStack(alignment: .leading, spacing: 8) {
                    Image(systemName: "chevron.left.forwardslash.chevron.right")
                        .font(.system(size: 44, weight: .semibold))
                        .foregroundStyle(.tint)
                    Text("连接 Codex 主机")
                        .font(.largeTitle.bold())
                    Text("在 Mac 或远程服务器运行 Codex Pad bridge，然后填写终端给出的地址与 Token。")
                        .foregroundStyle(.secondary)
                }

                VStack(alignment: .leading, spacing: 14) {
                    TextField("主机地址或配对链接", text: $serverURL)
                        .textInputAutocapitalization(.never)
                        .keyboardType(.URL)
                        .autocorrectionDisabled()
                        .textFieldStyle(.roundedBorder)
                    SecureField("Access Token", text: $token)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .textFieldStyle(.roundedBorder)

                    if !errorMessage.isEmpty {
                        Text(errorMessage)
                            .font(.footnote)
                            .foregroundStyle(.red)
                    }

                    HStack(spacing: 12) {
                        Button {
                            connect()
                        } label: {
                            Text("连接")
                                .frame(maxWidth: .infinity)
                        }
                        .buttonStyle(.borderedProminent)
                        .controlSize(.large)

                        Button {
                            pastePairingLink()
                        } label: {
                            Image(systemName: "doc.on.clipboard")
                                .frame(width: 28, height: 28)
                        }
                        .buttonStyle(.bordered)
                        .controlSize(.large)
                        .accessibilityLabel("粘贴配对链接")
                    }

                    Text("可直接粘贴终端里的配对链接，格式为 http://主机:端口/#t=TOKEN，或 codexpad://pair?url=...&token=...")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }

                VStack(alignment: .leading, spacing: 8) {
                    Text("主机端命令").font(.headline)
                    Text("cd ipad-codex\n./scripts/install.sh --service --cwd ~/projects\nnode scripts/link.mjs")
                        .font(.system(.footnote, design: .monospaced))
                        .textSelection(.enabled)
                        .padding(12)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(.quaternary, in: RoundedRectangle(cornerRadius: 12))
                }
            }
            .padding(24)
            .frame(maxWidth: 720)
            .frame(maxWidth: .infinity)
        }
    }

    private func connect() {
        errorMessage = ""
        do {
            if let pairing = HostStore.parsePairing(serverURL) {
                try hostStore.save(serverURL: pairing.serverURL, token: pairing.token)
            } else {
                try hostStore.save(serverURL: serverURL, token: token)
            }
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    private func pastePairingLink() {
        guard let text = UIPasteboard.general.string, !text.isEmpty else {
            errorMessage = "剪贴板里没有可用的链接"
            return
        }
        serverURL = text
        if let pairing = HostStore.parsePairing(text) {
            token = pairing.token
            errorMessage = ""
        }
    }
}

extension Notification.Name {
    static let codexPadReload = Notification.Name("codexpad.reload")
}
