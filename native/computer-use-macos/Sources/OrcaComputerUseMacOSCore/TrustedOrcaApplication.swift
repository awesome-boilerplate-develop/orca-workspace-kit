import Foundation

/// Bundle ids of the apps whose computer-use sidecar may drive this helper.
public enum TrustedOrcaApplication {
    static let helperBundleSuffix = ".computer-use"
    static let fallbackOwnerBundleId = "com.stablyai.orca"

    /// The helper ships as `<app id>.computer-use` (config/scripts/native-build/macos/build-computer-macos.mjs),
    /// so its own bundle id names the owning app; forks with their own app id trust only themselves.
    static func ownerBundleId(helperBundleId: String?) -> String {
        guard let helperBundleId, helperBundleId.hasSuffix(helperBundleSuffix) else {
            return fallbackOwnerBundleId
        }
        return String(helperBundleId.dropLast(helperBundleSuffix.count))
    }

    public static func isTrusted(bundleId: String) -> Bool {
        isTrusted(bundleId: bundleId, ownerBundleId: ownerBundleId(helperBundleId: Bundle.main.bundleIdentifier))
    }

    static func isTrusted(bundleId: String, ownerBundleId: String) -> Bool {
        // Why: `pnpm dev` launches as `<owner>.dev` and per-worktree wrapper apps use
        // `<owner>.dev.<name>`; the sidecar peer check must authorize both (#26498).
        bundleId == ownerBundleId ||
            bundleId == "\(ownerBundleId).dev" ||
            bundleId.hasPrefix("\(ownerBundleId).dev.") ||
            bundleId == "com.github.Electron"
    }
}
