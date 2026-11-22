import Foundation
import Security

@MainActor
final class HostStore: ObservableObject {
    @Published private(set) var serverURL: String
    @Published private(set) var token: String
    @Published private(set) var isConfigured: Bool

    private let defaults = UserDefaults.standard
    private let urlKey = "codexpad.serverURL"
    private let keychainAccount = "access-token"

    init() {
        let savedURL = defaults.string(forKey: urlKey) ?? ""
        let savedToken = KeychainStore.read(account: keychainAccount) ?? ""
        serverURL = savedURL
        token = savedToken
        isConfigured = !savedURL.isEmpty && !savedToken.isEmpty

        #if DEBUG
        if let rawLink = ProcessInfo.processInfo.environment["CODEXPAD_PAIRING_URL"],
           let pairing = Self.parsePairing(rawLink) {
            serverURL = pairing.serverURL
            token = pairing.token
            defaults.set(pairing.serverURL, forKey: urlKey)
            _ = KeychainStore.save(pairing.token, account: keychainAccount)
            isConfigured = true
        }
        #endif
    }

    var pairingURL: URL? {
        guard var components = URLComponents(string: serverURL) else { return nil }
        var allowed = CharacterSet.urlFragmentAllowed
        allowed.remove(charactersIn: "#")
        let encoded = token.addingPercentEncoding(withAllowedCharacters: allowed) ?? token
        components.fragment = "t=\(encoded)"
        return components.url
    }

    var displayHost: String {
        URL(string: serverURL)?.host ?? "Codex Pad"
    }

    func save(serverURL rawURL: String, token rawToken: String) throws {
        guard let normalized = Self.normalizeURL(rawURL) else {
            throw HostStoreError.invalidURL
        }
        let trimmedToken = rawToken.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmedToken.isEmpty else {
            throw HostStoreError.missingToken
        }

        serverURL = normalized
        token = trimmedToken
        defaults.set(normalized, forKey: urlKey)
        if !KeychainStore.save(trimmedToken, account: keychainAccount) {
            throw HostStoreError.keychainFailed
        }
        isConfigured = true
    }

    func handleOpenURL(_ url: URL) {
        guard let pairing = Self.parsePairing(url.absoluteString) else { return }
        try? save(serverURL: pairing.serverURL, token: pairing.token)
    }

    func disconnect() {
        defaults.removeObject(forKey: urlKey)
        KeychainStore.delete(account: keychainAccount)
        serverURL = ""
        token = ""
        isConfigured = false
    }

    static func normalizeURL(_ value: String) -> String? {
        var text = value.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return nil }
        if !text.lowercased().hasPrefix("http://") && !text.lowercased().hasPrefix("https://") {
            text = "http://\(text)"
        }
        guard var components = URLComponents(string: text),
              let scheme = components.scheme?.lowercased(),
              scheme == "http" || scheme == "https",
              components.host != nil else {
            return nil
        }
        components.path = components.path.replacingOccurrences(of: "/+$", with: "", options: .regularExpression)
        components.query = nil
        components.fragment = nil
        return components.string?.replacingOccurrences(of: "/+$", with: "", options: .regularExpression)
    }

    static func parsePairing(_ value: String) -> CodexPairing? {
        let trimmed = value.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty, let components = URLComponents(string: trimmed) else { return nil }

        if components.scheme?.lowercased() == "codexpad" {
            let items = components.queryItems ?? []
            guard let rawURL = items.first(where: { $0.name == "url" || $0.name == "host" })?.value,
                  let pairingToken = items.first(where: { $0.name == "token" || $0.name == "t" })?.value,
                  !pairingToken.isEmpty,
                  let normalized = normalizeURL(rawURL) else {
                return nil
            }
            return CodexPairing(serverURL: normalized, token: pairingToken)
        }

        guard let scheme = components.scheme?.lowercased(),
              scheme == "http" || scheme == "https",
              let normalized = normalizeURL(trimmed) else {
            return nil
        }

        if let fragment = components.fragment, !fragment.isEmpty {
            let items = URLComponents(string: "?\(fragment)")?.queryItems ?? []
            if let pairingToken = items.first(where: { $0.name == "t" || $0.name == "token" })?.value,
               !pairingToken.isEmpty {
                return CodexPairing(serverURL: normalized, token: pairingToken)
            }
        }
        return nil
    }
}

struct CodexPairing: Equatable {
    let serverURL: String
    let token: String
}

enum HostStoreError: LocalizedError {
    case invalidURL
    case missingToken
    case keychainFailed

    var errorDescription: String? {
        switch self {
        case .invalidURL:
            return "请输入 http:// 或 https:// 主机地址"
        case .missingToken:
            return "请输入 Access Token"
        case .keychainFailed:
            return "无法把 Token 保存到钥匙串"
        }
    }
}

enum KeychainStore {
    private static let service = "com.codexpad.app"

    static func save(_ value: String, account: String) -> Bool {
        let data = Data(value.utf8)
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
        ]
        SecItemDelete(query as CFDictionary)
        var attributes = query
        attributes[kSecValueData as String] = data
        attributes[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        return SecItemAdd(attributes as CFDictionary, nil) == errSecSuccess
    }

    static func read(account: String) -> String? {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne,
        ]
        var result: AnyObject?
        guard SecItemCopyMatching(query as CFDictionary, &result) == errSecSuccess,
              let data = result as? Data else {
            return nil
        }
        return String(data: data, encoding: .utf8)
    }

    static func delete(account: String) {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
        ]
        SecItemDelete(query as CFDictionary)
    }
}
