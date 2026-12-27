import AppKit

/// The faceplate and its controls share a top-left, 388 × 752 coordinate system.
/// The display is a separate subview mounted by the window controller.
final class HardwareView: NSView {
    var onHome: () -> Void = {}
    var onHomeDouble: () -> Void = {}
    var onPower: () -> Void = {}
    var onMute: () -> Void = {}
    var onVolumeUp: () -> Void = {}
    var onVolumeDown: () -> Void = {}

    override var isFlipped: Bool { true }
    override var mouseDownCanMoveWindow: Bool { false }
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }

    private var scaleX: CGFloat { bounds.width / 388 }
    private var scaleY: CGFloat { bounds.height / 752 }
    private var tracking: Switch?
    private var pressed: Switch? {
        didSet { if pressed != oldValue { needsDisplay = true } }
    }

    override func draw(_ dirtyRect: NSRect) {
        guard let context = NSGraphicsContext.current?.cgContext else { return }
        context.saveGState()
        context.clear(dirtyRect)
        context.scaleBy(x: scaleX, y: scaleY)
        let face = Faceplate(context: context)
        for key in Switch.allCases where key != .home {
            face.drawMetalButton(key, pressed: key == pressed)
        }
        face.drawFrame()
        face.drawReceiver()
        face.drawCamera()
        face.drawHomeButton(pressed: pressed == .home)
        context.restoreGState()
    }

    private func button(at event: NSEvent) -> Switch? {
        let p = convert(event.locationInWindow, from: nil)
        let point = CGPoint(x: p.x / scaleX, y: p.y / scaleY)
        return Switch.allCases.first { $0.target.contains(point) }
    }

    override func resetCursorRects() {
        super.resetCursorRects()
        for key in Switch.allCases {
            let target = key.target.applying(CGAffineTransform(scaleX: scaleX, y: scaleY))
            addCursorRect(target, cursor: .pointingHand)
        }
    }

    override func mouseDown(with event: NSEvent) {
        tracking = button(at: event)
        pressed = tracking
        if tracking == nil { window?.performDrag(with: event) }
    }

    override func mouseDragged(with event: NSEvent) {
        pressed = tracking == button(at: event) ? tracking : nil
    }

    override func mouseUp(with event: NSEvent) {
        defer { tracking = nil; pressed = nil }
        guard let key = tracking, button(at: event) == key else { return }
        switch key {
        case .power: onPower()
        case .mute: onMute()
        case .volumeUp: onVolumeUp()
        case .volumeDown: onVolumeDown()
        case .home:
            if event.clickCount == 2 { onHomeDouble() } else { onHome() }
        }
    }
}

private enum Switch: CaseIterable {
    case power, mute, volumeUp, volumeDown, home

    var frame: CGRect {
        switch self {
        case .power:      return CGRect(x: 267, y: 1.5, width: 65, height: 9)
        case .mute:       return CGRect(x: 1, y: 71, width: 9, height: 39)
        case .volumeUp:   return CGRect(x: 1.5, y: 139, width: 9, height: 31)
        case .volumeDown: return CGRect(x: 1.5, y: 202, width: 9, height: 31)
        case .home:       return CGRect(x: 158, y: 645, width: 72, height: 72)
        }
    }

    // Give the narrow switches enough room to be hit at smaller window scales.
    var target: CGRect {
        switch self {
        case .power: return CGRect(x: frame.minX - 5, y: 0, width: frame.width + 10, height: 21)
        case .home: return frame
        default: return CGRect(x: 0, y: frame.minY - 6, width: 21, height: frame.height + 12)
        }
    }
}

private struct Faceplate {
    let context: CGContext

    private func color(_ hex: Int, alpha: CGFloat = 1) -> CGColor {
        CGColor(srgbRed: CGFloat((hex >> 16) & 255) / 255,
                green: CGFloat((hex >> 8) & 255) / 255,
                blue: CGFloat(hex & 255) / 255, alpha: alpha)
    }

    private func rounded(_ rect: CGRect, _ radius: CGFloat) -> CGPath {
        CGPath(roundedRect: rect, cornerWidth: radius, cornerHeight: radius, transform: nil)
    }

    private func circle(_ x: CGFloat, _ y: CGFloat, _ radius: CGFloat) -> CGPath {
        CGPath(ellipseIn: CGRect(x: x - radius, y: y - radius, width: radius * 2, height: radius * 2),
               transform: nil)
    }

    private func fill(_ shape: CGPath, _ hex: Int, alpha: CGFloat = 1) {
        context.setFillColor(color(hex, alpha: alpha))
        context.addPath(shape)
        context.fillPath()
    }

    private func shade(_ shape: CGPath, _ colors: [Int], stops: [CGFloat]? = nil, horizontal: Bool = false) {
        let rect = shape.boundingBox
        let gradient = CGGradient(colorsSpace: CGColorSpace(name: CGColorSpace.sRGB),
                                  colors: colors.map { color($0) } as CFArray, locations: stops)!
        let end = horizontal ? CGPoint(x: rect.maxX, y: rect.minY) : CGPoint(x: rect.minX, y: rect.maxY)
        context.saveGState()
        context.addPath(shape)
        context.clip()
        context.drawLinearGradient(gradient, start: rect.origin, end: end, options: [])
        context.restoreGState()
    }

    func drawMetalButton(_ button: Switch, pressed: Bool) {
        let top = button == .power
        let inset: CGFloat = pressed ? 2.4 : 0
        let frame = button.frame.offsetBy(dx: top ? 0 : inset, dy: top ? inset : 0)
        fill(rounded(frame, 1.9), 0x292a2b)
        shade(rounded(frame.insetBy(dx: 0.6, dy: 0.6), 1.4),
              [0x636566, 0xf9f9f8, 0x9c9d9e, 0xdcdddd, 0xa6a6a6, 0xf9fafa, 0x525357],
              stops: [0, 0.055, 0.13, 0.5, 0.85, 0.93, 1], horizontal: top)
        var edge = frame.insetBy(dx: 1, dy: 1)
        if top { edge.size.height = 0.7 } else { edge.size.width = 0.7 }
        fill(rounded(edge, 0.35), 0xffffff, alpha: 0.55)
    }

    func drawFrame() {
        let body = CGRect(x: 6, y: 6, width: 376, height: 740)
        func contour(_ inset: CGFloat) -> CGPath {
            rounded(body.insetBy(dx: inset, dy: inset), 57 - inset)
        }

        // Polished edges surround the flat steel antenna band. Vary the reflections
        // along both axes to keep the corners distinct from the straight edges.
        fill(contour(0), 0x242525)
        shade(contour(0.6), [0xe5e5e5, 0xffffff, 0x97999b, 0xf4f5f7, 0x6e6f71],
              stops: [0, 0.05, 0.38, 0.95, 1])
        shade(contour(1.2), [0x66686b, 0xf8f9f9, 0x8b8d8e, 0xbcbdbf, 0xe5e6e6,
                             0x999b9e, 0xbfc0c0, 0x7b7b7d, 0xededed, 0x494a4b],
              stops: [0, 0.023, 0.05, 0.10, 0.19, 0.53, 0.90, 0.95, 0.976, 1])
        context.saveGState()
        context.setAlpha(0.8)
        shade(contour(1.2), [0x9e9e9e, 0xe2e3e4, 0x808185, 0xd8d9da, 0x9b9c9f,
                             0xf1f2f3, 0x89898a, 0xd8d9d9, 0x858688],
              stops: [0, 0.028, 0.086, 0.19, 0.48, 0.79, 0.91, 0.966, 1], horizontal: true)
        context.restoreGState()
        for seam in [CGRect(x: 97, y: 6, width: 6, height: 5),
                     CGRect(x: 6, y: 670, width: 5, height: 6),
                     CGRect(x: 377, y: 670, width: 5, height: 6)] {
            fill(rounded(seam, 0), 0x272728)
        }

        // Gasket, fine chamfer, then the front glass.
        fill(contour(3.5), 0x111214)
        shade(contour(4.3), [0x636567, 0x202124, 0x333436, 0x17181a],
              stops: [0, 0.075, 0.90, 1])
        fill(contour(5.4), 0x050507)
        shade(contour(6.2), [0x343537, 0x16171a, 0x0e0f12, 0x252627],
              stops: [0, 0.10, 0.90, 1])
        let glass = contour(6.8)
        shade(glass, [0x18191b, 0x101012, 0x060607, 0x080809, 0x0c0c0e],
              stops: [0, 0.19, 0.52, 0.92, 1])
        context.saveGState()
        context.addPath(glass)
        context.clip()
        let reflection = CGMutablePath()
        reflection.move(to: CGPoint(x: 213, y: 10))
        reflection.addLine(to: CGPoint(x: 380, y: 10))
        reflection.addLine(to: CGPoint(x: 380, y: 363))
        reflection.closeSubpath()
        context.setAlpha(0.11)
        shade(reflection, [0xf7f8fb, 0x676870, 0x1b1c1f])
        context.restoreGState()

        // A thin reveal around the display stays visible when the LCD is asleep.
        let screen = CGRect(x: 34, y: 136, width: 320, height: 480)
        shade(rounded(screen.insetBy(dx: -1, dy: -1), 1), [0x050505, 0x212123])
        fill(rounded(screen, 0), 0x000000)
    }

    func drawReceiver() {
        let slot = CGRect(x: 158, y: 66, width: 72, height: 14)
        shade(rounded(slot, 7), [0x050506, 0x222326, 0x6b6b6b])
        fill(rounded(slot.insetBy(dx: 0.8, dy: 0.8), 6.2), 0x020203)
        let grille = rounded(slot.insetBy(dx: 2, dy: 2), 5)
        shade(grille, [0x0c0d0e, 0x454649, 0x85868a, 0x46474a], stops: [0, 0.25, 0.83, 1])
        context.saveGState()
        context.addPath(grille)
        context.clip()
        let perforations = CGMutablePath()
        for row in 0..<7 {
            for column in 0..<40 {
                let x = 160 + CGFloat(column) * 1.77 + (row.isMultiple(of: 2) ? 0 : 0.885)
                perforations.addPath(circle(x, 68.6 + CGFloat(row) * 1.51, 0.66))
            }
        }
        fill(perforations, 0x0b0b0c)
        context.restoreGState()
    }

    func drawCamera() {
        let x: CGFloat = 132
        let y: CGFloat = 73
        shade(circle(x, y, 9.5), [0x070708, 0x323337])
        fill(circle(x, y, 8.8), 0x070708)
        shade(circle(x, y, 6.1), [0x22232c, 0x09090a, 0x393a45])
        fill(circle(x, y, 5.3), 0x020306)
        shade(circle(x, y, 3.9), [0x343b55, 0x0c1120, 0x324162])
        fill(circle(x, y, 2.6), 0x03060f)
        fill(circle(x - 1.45, y - 1.8, 0.85), 0xabc0f4, alpha: 0.6)
        fill(circle(x + 1.2, y + 2.8, 0.55), 0x6da9cc, alpha: 0.5)

        // The black ink masks most of the proximity and ambient-light sensors.
        fill(rounded(CGRect(x: 176, y: 35, width: 36, height: 9), 4.5), 0x09080b, alpha: 0.38)
        fill(circle(181, 39.5, 3.6), 0x0b0b0e, alpha: 0.32)
        fill(circle(207, 39.5, 3.6), 0x0b0b0e, alpha: 0.32)
    }

    func drawHomeButton(pressed: Bool) {
        let frame = Switch.home.frame
        func disc(_ inset: CGFloat) -> CGPath {
            circle(frame.midX, frame.midY, frame.width / 2 - inset)
        }
        shade(disc(0), [0x000001, 0x1c1c1e, 0x48484a])
        fill(disc(0.9), 0x020203)
        let key = disc(pressed ? 3 : 1.8)
        shade(key, [0x070708, 0x0c0c0d, 0x1c1c1e, 0x565658], stops: [0, 0.45, 0.70, 1])
        context.saveGState()
        context.addPath(key)
        context.clip()
        // A curved lower reflection makes the key read as a shallow concavity.
        fill(circle(frame.midX, frame.midY + 90, 82), 0xffffff, alpha: 0.055)
        context.restoreGState()
        if pressed { fill(key, 0x000000, alpha: 0.5) }

        let mark = frame.insetBy(dx: 23.5, dy: 23.5).offsetBy(dx: 0, dy: pressed ? 1 : 0)
        context.addPath(rounded(mark, 5.5))
        context.setLineWidth(2.25)
        context.setStrokeColor(color(pressed ? 0x99999a : 0xd3d3d5))
        context.strokePath()
    }
}
