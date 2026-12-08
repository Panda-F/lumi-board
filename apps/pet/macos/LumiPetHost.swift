import AppKit
import Foundation
import WebKit

struct HitRect: Decodable {
    let x: CGFloat
    let y: CGFloat
    let w: CGFloat
    let h: CGFloat

    func contains(_ pt: CGPoint) -> Bool {
        return pt.x >= x && pt.x <= (x + w) && pt.y >= y && pt.y <= (y + h)
    }
}

struct PetState: Codable {
    var xp: Int
    var affinity: Int
    var ramenCoins: Int
    var scale: Double
    var originX: Double?
    var originY: Double?
}

final class LumiSchemeHandler: NSObject, WKURLSchemeHandler {
    private let rootDir: String

    init(rootDir: String) {
        self.rootDir = rootDir
    }

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        guard let url = urlSchemeTask.request.url else {
            urlSchemeTask.didFailWithError(NSError(domain: "LumiPet", code: 400))
            return
        }
        var relPath = url.path
        if relPath.isEmpty || relPath == "/" {
            relPath = "/index.html"
        }
        let fullPath = (rootDir as NSString).appendingPathComponent(String(relPath.dropFirst()))
        guard let data = try? Data(contentsOf: URL(fileURLWithPath: fullPath)) else {
            urlSchemeTask.didFailWithError(NSError(domain: "LumiPet", code: 404))
            return
        }

        let ext = (fullPath as NSString).pathExtension.lowercased()
        let mime: String
        switch ext {
        case "html": mime = "text/html; charset=utf-8"
        case "js", "mjs": mime = "application/javascript; charset=utf-8"
        case "css": mime = "text/css; charset=utf-8"
        case "png": mime = "image/png"
        case "svg": mime = "image/svg+xml"
        case "json": mime = "application/json"
        default: mime = "application/octet-stream"
        }

        let response = HTTPURLResponse(
            url: url,
            statusCode: 200,
            httpVersion: "HTTP/1.1",
            headerFields: [
                "Content-Type": mime,
                "Content-Length": "\(data.count)",
                "Cache-Control": "public, max-age=31536000, immutable"
            ]
        )!
        urlSchemeTask.didReceive(response)
        urlSchemeTask.didReceive(data)
        urlSchemeTask.didFinish()
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {}
}

final class PetOverlayPanel: NSPanel {
    var allowKeyboardFocus = false
    override var canBecomeKey: Bool { allowKeyboardFocus }
    override var canBecomeMain: Bool { false }
}

final class AppDelegate: NSObject, NSApplicationDelegate, WKScriptMessageHandler {
    private var panel: PetOverlayPanel!
    private var webView: WKWebView!
    private var statusItem: NSStatusItem!
    private var hitRects: [HitRect] = [HitRect(x: 190, y: 150, w: 170, h: 190)]
    private var mouseTimer: Timer?
    private var watchTimer: Timer?
    private var lastCardsMtime: Date?
    private var lastSettingsMtime: Date?
    private var currentLocale: String = "en"
    private var isDragging = false
    private var lastHoverSent = false
    private var hoverExitWorkItem: DispatchWorkItem?
    private var dragInitialOrigin: NSPoint = .zero
    private var dragInitialMouse: NSPoint = .zero
    private var prevDragMouseX: CGFloat = 0
    private var prevDragTimestamp: TimeInterval = 0

    private let panelWidth: CGFloat = 380
    private let panelHeight: CGFloat = 350

    private var lumiHome: String {
        ProcessInfo.processInfo.environment["LUMI_HOME"]
            ?? (NSHomeDirectory() as NSString).appendingPathComponent(".lumi")
    }

    private var petStatePath: String {
        (lumiHome as NSString).appendingPathComponent("pet-state.json")
    }

    private var lumiBinPath: String {
        let localBin = (NSHomeDirectory() as NSString).appendingPathComponent(".local/bin/lumi")
        return FileManager.default.fileExists(atPath: localBin) ? localBin : "/usr/local/bin/lumi"
    }

    private var bunBinPath: String {
        let candidates = [
            (NSHomeDirectory() as NSString).appendingPathComponent(".bun/bin/bun"),
            "/opt/homebrew/bin/bun",
            "/usr/local/bin/bun"
        ]
        return candidates.first { FileManager.default.fileExists(atPath: $0) } ?? "/usr/bin/env"
    }

    private var petState = PetState(xp: 120, affinity: 65, ramenCoins: 3, scale: 1.0, originX: nil, originY: nil)

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.accessory)
        loadPetState()
        setupStatusBar()
        setupTransparentPanel()
        startHitTestLoop()
        startBoardSyncLoop()

        if let idx = CommandLine.arguments.firstIndex(of: "--snapshot"),
           idx + 1 < CommandLine.arguments.count {
            let outPath = CommandLine.arguments[idx + 1]
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.0) { [weak self] in
                self?.sendEventToWeb(["type": "snapshotPreview"])
            }
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.6) { [weak self] in
                guard let webView = self?.webView else {
                    NSApp.terminate(nil)
                    return
                }
                let snapCfg = WKSnapshotConfiguration()
                webView.takeSnapshot(with: snapCfg) { image, _ in
                    if let image = image,
                       let tiff = image.tiffRepresentation,
                       let rep = NSBitmapImageRep(data: tiff),
                       let png = rep.representation(using: .png, properties: [:]) {
                        try? png.write(to: URL(fileURLWithPath: outPath))
                    }
                    NSApp.terminate(nil)
                }
            }
        }
    }

    private func loadPetState() {
        try? FileManager.default.createDirectory(atPath: lumiHome, withIntermediateDirectories: true)
        if let data = try? Data(contentsOf: URL(fileURLWithPath: petStatePath)),
           let decoded = try? JSONDecoder().decode(PetState.self, from: data) {
            petState = decoded
        } else {
            savePetState()
        }
    }

    private func savePetState() {
        if let data = try? JSONEncoder().encode(petState) {
            try? data.write(to: URL(fileURLWithPath: petStatePath), options: .atomic)
        }
    }

    private func setupStatusBar() {
        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        statusItem.button?.title = "🎀"
        rebuildStatusMenu()
    }

    private func rebuildStatusMenu() {
        let isZh = (currentLocale == "zh")
        let menu = NSMenu()
        menu.addItem(NSMenuItem(
            title: isZh ? "显示 / 隐藏千花桌宠" : "Show / Hide Chika Pet",
            action: #selector(toggleVisibility),
            keyEquivalent: ""
        ))
        menu.addItem(NSMenuItem(
            title: isZh ? "在 Herdr 打开 Lumi 看板" : "Open Lumi Board in Herdr",
            action: #selector(openHerdrBoard),
            keyEquivalent: "b"
        ))
        menu.addItem(NSMenuItem.separator())
        menu.addItem(NSMenuItem(
            title: isZh ? "💡 快速记一条想法" : "💡 Quick Capture Idea",
            action: #selector(menuQuickIdea),
            keyEquivalent: "n"
        ))
        menu.addItem(NSMenuItem(
            title: isZh ? "🍅 开启 25 分钟番茄钟" : "🍅 Start 25m Pomodoro",
            action: #selector(menuPomodoro),
            keyEquivalent: "p"
        ))
        menu.addItem(NSMenuItem(
            title: isZh ? "♪ 跳一段书记舞" : "♪ Chika Dance",
            action: #selector(menuDance),
            keyEquivalent: "d"
        ))
        menu.addItem(NSMenuItem.separator())

        let scaleMenu = NSMenu()
        let scaleOptions: [(String, Int)] = isZh
            ? [("紧凑 (85%)", 85), ("标准 (100%)", 100), ("大号 (115%)", 115)]
            : [("Compact (85%)", 85), ("Default (100%)", 100), ("Large (115%)", 115)]
        for (title, tag) in scaleOptions {
            let item = NSMenuItem(title: title, action: #selector(changeScale(_:)), keyEquivalent: "")
            item.tag = tag
            scaleMenu.addItem(item)
        }
        let scaleRoot = NSMenuItem(title: isZh ? "桌宠尺寸" : "Pet Size", action: nil, keyEquivalent: "")
        scaleRoot.submenu = scaleMenu
        menu.addItem(scaleRoot)

        menu.addItem(NSMenuItem(
            title: isZh ? "🌐 切换为 English" : "🌐 Switch to 简体中文",
            action: #selector(toggleLanguage),
            keyEquivalent: "l"
        ))
        menu.addItem(NSMenuItem(
            title: isZh ? "重置位置到屏幕右下角" : "Reset Position to Bottom-Right",
            action: #selector(resetPosition),
            keyEquivalent: ""
        ))
        menu.addItem(NSMenuItem.separator())
        menu.addItem(NSMenuItem(
            title: isZh ? "退出千花桌宠" : "Quit Chika Pet",
            action: #selector(quitApp),
            keyEquivalent: "q"
        ))

        for item in menu.items { item.target = self }
        for item in scaleMenu.items { item.target = self }
        statusItem?.menu = menu
    }

    private func defaultBottomRightOrigin() -> NSPoint {
        let visible = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
        return NSPoint(
            x: visible.maxX - panelWidth - 16,
            y: visible.minY + 12
        )
    }

    private func setupTransparentPanel() {
        let origin: NSPoint
        if let ox = petState.originX, let oy = petState.originY {
            origin = NSPoint(x: ox, y: oy)
        } else {
            origin = defaultBottomRightOrigin()
        }

        let rect = NSRect(x: origin.x, y: origin.y, width: panelWidth, height: panelHeight)
        panel = PetOverlayPanel(
            contentRect: rect,
            styleMask: [.borderless, .nonactivatingPanel],
            backing: .buffered,
            defer: false
        )
        panel.level = .floating
        panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .stationary]
        panel.isOpaque = false
        panel.backgroundColor = .clear
        panel.hasShadow = false
        panel.hidesOnDeactivate = false
        panel.isMovableByWindowBackground = false

        let config = WKWebViewConfiguration()
        let uiDir = (Bundle.main.resourcePath! as NSString).appendingPathComponent("ui")
        config.setURLSchemeHandler(LumiSchemeHandler(rootDir: uiDir), forURLScheme: "lumi-pet")
        config.userContentController.add(self, name: "lumiHost")

        webView = WKWebView(frame: NSRect(x: 0, y: 0, width: panelWidth, height: panelHeight), configuration: config)
        webView.setValue(false, forKey: "drawsBackground")
        panel.contentView = webView

        webView.load(URLRequest(url: URL(string: "lumi-pet://app/index.html")!))
        panel.orderFrontRegardless()
    }

    private func updateHoverState(_ nextHover: Bool) {
        if nextHover {
            hoverExitWorkItem?.cancel()
            hoverExitWorkItem = nil
            if !lastHoverSent {
                lastHoverSent = true
                sendEventToWeb(["type": "hoverState", "hovered": true])
            }
        } else if lastHoverSent && hoverExitWorkItem == nil {
            let work = DispatchWorkItem { [weak self] in
                guard let self = self else { return }
                self.hoverExitWorkItem = nil
                self.lastHoverSent = false
                self.sendEventToWeb(["type": "hoverState", "hovered": false])
            }
            hoverExitWorkItem = work
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.32, execute: work)
        }
    }

    // ─── Dynamic 30Hz Pixel/Hit-Rect Click-Through Engine ───
    private func startHitTestLoop() {
        let isSnapshotRun = CommandLine.arguments.contains("--snapshot")
        mouseTimer = Timer.scheduledTimer(withTimeInterval: 0.035, repeats: true) { [weak self] _ in
            guard let self = self, self.panel.isVisible else { return }
            if isSnapshotRun { return }
            if self.panel.allowKeyboardFocus || self.isDragging {
                if self.panel.ignoresMouseEvents {
                    self.panel.ignoresMouseEvents = false
                }
                return
            }

            let mouseScreen = NSEvent.mouseLocation
            let frame = self.panel.frame
            if !frame.contains(mouseScreen) {
                if !self.panel.ignoresMouseEvents {
                    self.panel.ignoresMouseEvents = true
                }
                self.updateHoverState(false)
                return
            }

            let localPt = CGPoint(
                x: mouseScreen.x - frame.minX,
                y: frame.height - (mouseScreen.y - frame.minY)
            )
            let hit = self.hitRects.contains { $0.contains(localPt) }
            if self.panel.ignoresMouseEvents == hit {
                self.panel.ignoresMouseEvents = !hit
            }
            self.updateHoverState(hit)

            // Normalized pointer offset relative to Chika's bust center (~x:290, y:245) for subtle 120Hz gaze/lean
            let rx = max(-1.0, min(1.0, Double((localPt.x - 290.0) / 140.0)))
            let ry = max(-1.0, min(1.0, Double((localPt.y - 245.0) / 140.0)))
            self.sendEventToWeb(["type": "pointer", "rx": rx, "ry": ry, "dragging": false])
        }
    }

    private func startBoardSyncLoop() {
        syncBoardSnapshot(force: true)
        watchTimer = Timer.scheduledTimer(withTimeInterval: 2.2, repeats: true) { [weak self] _ in
            self?.syncBoardSnapshot(force: false)
        }
    }

    private func syncBoardSnapshot(force: Bool) {
        let cardsDir = (lumiHome as NSString).appendingPathComponent("cards")
        let settingsFile = (lumiHome as NSString).appendingPathComponent("settings.json")
        if !force {
            let cMtime = (try? FileManager.default.attributesOfItem(atPath: cardsDir))?[.modificationDate] as? Date
            let sMtime = (try? FileManager.default.attributesOfItem(atPath: settingsFile))?[.modificationDate] as? Date
            if cMtime == lastCardsMtime && sMtime == lastSettingsMtime { return }
            lastCardsMtime = cMtime
            lastSettingsMtime = sMtime
        }

        DispatchQueue.global(qos: .utility).async { [weak self] in
            guard let self = self else { return }
            guard let output = self.runLumiCommand(["ls", "--json"]),
                  let data = output.data(using: .utf8),
                  let jsonObj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
                return
            }

            let cards = (jsonObj["cards"] as? [[String: Any]]) ?? []
            let locale = (jsonObj["locale"] as? String) == "zh" ? "zh" : "en"
            let todoCards = cards.filter { ($0["column"] as? String) == "todo" }
            let topTodoTitle = (todoCards.first?["title"] as? String) ?? ""
            let blockedCount = todoCards.filter { ($0["todoState"] as? String) == "blocked" }.count

            var payload: [String: Any] = [
                "type": "boardSync",
                "locale": locale,
                "topTodoTitle": topTodoTitle,
                "blockedCount": blockedCount
            ]
            if let stats = jsonObj["stats"] {
                payload["stats"] = stats
            }
            DispatchQueue.main.async { [weak self] in
                guard let self = self else { return }
                if self.currentLocale != locale {
                    self.currentLocale = locale
                    self.rebuildStatusMenu()
                }
                payload["petState"] = [
                    "xp": self.petState.xp,
                    "affinity": self.petState.affinity,
                    "ramenCoins": self.petState.ramenCoins,
                    "scale": self.petState.scale
                ]
                self.sendEventToWeb(payload)
            }
        }
    }

    private func runLumiCommand(_ args: [String]) -> String? {
        let proc = Process()
        let envPath = "\(NSHomeDirectory())/.bun/bin:\(NSHomeDirectory())/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"
        var env = ProcessInfo.processInfo.environment
        env["PATH"] = envPath
        proc.environment = env

        if FileManager.default.fileExists(atPath: bunBinPath) && bunBinPath.hasSuffix("bun") {
            proc.executableURL = URL(fileURLWithPath: bunBinPath)
            proc.arguments = ["run", lumiBinPath] + args
        } else {
            proc.executableURL = URL(fileURLWithPath: lumiBinPath)
            proc.arguments = args
        }

        let pipe = Pipe()
        proc.standardOutput = pipe
        proc.standardError = Pipe()
        do {
            try proc.run()
            proc.waitUntilExit()
            let data = pipe.fileHandleForReading.readDataToEndOfFile()
            return String(data: data, encoding: .utf8)
        } catch {
            return nil
        }
    }

    private func sendEventToWeb(_ dict: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: dict),
              let jsonStr = String(data: data, encoding: .utf8) else { return }
        DispatchQueue.main.async { [weak self] in
            self?.webView.evaluateJavaScript("window.__onLumiHostEvent && window.__onLumiHostEvent(\(jsonStr));", completionHandler: nil)
        }
    }

    // ─── WKScriptMessageHandler (JS -> Swift Native Bridge) ───
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any],
              let type = body["type"] as? String else { return }

        switch type {
        case "ready":
            syncBoardSnapshot(force: true)

        case "hitRects":
            if let rawRects = body["rects"] as? [[String: Any]],
               let data = try? JSONSerialization.data(withJSONObject: rawRects),
               let parsed = try? JSONDecoder().decode([HitRect].self, from: data),
               !parsed.isEmpty {
                self.hitRects = parsed
            }

        case "dragBegin":
            isDragging = true
            panel.ignoresMouseEvents = false
            dragInitialOrigin = panel.frame.origin
            dragInitialMouse = NSEvent.mouseLocation
            prevDragMouseX = dragInitialMouse.x
            prevDragTimestamp = ProcessInfo.processInfo.systemUptime
            sendEventToWeb(["type": "pointer", "rx": 0, "ry": -0.3, "dragVx": 0, "dragging": true])

        case "dragUpdate":
            guard isDragging else { break }
            let cur = NSEvent.mouseLocation
            let now = ProcessInfo.processInfo.systemUptime
            let dt = max(0.008, now - prevDragTimestamp)
            let vx = Double(cur.x - prevDragMouseX) / dt
            prevDragMouseX = cur.x
            prevDragTimestamp = now

            let nextOrigin = NSPoint(
                x: dragInitialOrigin.x + (cur.x - dragInitialMouse.x),
                y: dragInitialOrigin.y + (cur.y - dragInitialMouse.y)
            )
            panel.setFrameOrigin(nextOrigin)
            sendEventToWeb(["type": "pointer", "rx": 0, "ry": -0.2, "dragVx": vx, "dragging": true])

        case "dragEnd":
            if isDragging {
                isDragging = false
                petState.originX = Double(panel.frame.origin.x)
                petState.originY = Double(panel.frame.origin.y)
                savePetState()
                sendEventToWeb(["type": "dragLanded"])
            }

        case "focusInput":
            let active = (body["active"] as? Bool) ?? false
            panel.allowKeyboardFocus = active
            if active {
                NSApp.activate(ignoringOtherApps: true)
                panel.makeKeyAndOrderFront(nil)
            } else {
                panel.resignKey()
            }

        case "createIdea":
            if let title = body["title"] as? String, !title.isEmpty {
                DispatchQueue.global(qos: .userInitiated).async { [weak self] in
                    _ = self?.runLumiCommand(["idea", title, "--source", "千花桌宠"])
                    self?.syncBoardSnapshot(force: true)
                }
            }

        case "openHerdrBoard":
            openHerdrBoard()

        case "toggleLanguage":
            toggleLanguage()

        case "reward":
            let xpD = (body["xpDelta"] as? Int) ?? 0
            let rmD = (body["ramenDelta"] as? Int) ?? 0
            let afD = (body["affinityDelta"] as? Int) ?? 0
            petState.xp = max(0, petState.xp + xpD)
            petState.ramenCoins = max(0, petState.ramenCoins + rmD)
            petState.affinity = max(0, petState.affinity + afD)
            savePetState()

        default:
            break
        }
    }

    // ─── Menu Actions ───
    @objc private func toggleVisibility() {
        if panel.isVisible {
            panel.orderOut(nil)
        } else {
            panel.orderFrontRegardless()
        }
    }

    @objc private func openHerdrBoard() {
        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            _ = self?.runLumiCommand(["herdr", "open"])
        }
    }

    @objc private func toggleLanguage() {
        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            _ = self?.runLumiCommand(["lang", "toggle"])
            self?.syncBoardSnapshot(force: true)
        }
    }

    @objc private func menuQuickIdea() {
        panel.orderFrontRegardless()
        panel.allowKeyboardFocus = true
        NSApp.activate(ignoringOtherApps: true)
        panel.makeKeyAndOrderFront(nil)
        sendEventToWeb(["type": "menuCommand", "command": "idea"])
    }

    @objc private func menuPomodoro() {
        panel.orderFrontRegardless()
        sendEventToWeb(["type": "menuCommand", "command": "pomodoro"])
    }

    @objc private func menuDance() {
        panel.orderFrontRegardless()
        sendEventToWeb(["type": "menuCommand", "command": "dance"])
    }

    @objc private func changeScale(_ sender: NSMenuItem) {
        let s = Double(sender.tag) / 100.0
        petState.scale = s
        savePetState()
        syncBoardSnapshot(force: true)
    }

    @objc private func resetPosition() {
        let origin = defaultBottomRightOrigin()
        panel.setFrameOrigin(origin)
        petState.originX = Double(origin.x)
        petState.originY = Double(origin.y)
        savePetState()
        panel.orderFrontRegardless()
    }

    @objc private func quitApp() {
        NSApp.terminate(nil)
    }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.run()
