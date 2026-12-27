import AppKit

// Rebuild the Dock icon after running the simulator's preview suite.
let directory = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
let iconset = directory.appendingPathComponent("build/Device.iconset")
try FileManager.default.createDirectory(at: iconset, withIntermediateDirectories:true)
guard let device = NSImage(contentsOf:directory.appendingPathComponent("build/Previews/Home.png")) else {
    fatalError("Run make test first.")
}
for points in [16,32,128,256,512] {
    for scale in [1,2] {
        let size = points * scale
        let rep = NSBitmapImageRep(bitmapDataPlanes:nil, pixelsWide:size,pixelsHigh:size,bitsPerSample:8,
            samplesPerPixel:4, hasAlpha:true, isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
        rep.size = NSSize(width:1024,height:1024)
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep:rep)
        NSGraphicsContext.current!.imageInterpolation = .high
        let back = NSBezierPath(roundedRect:NSRect(x:90,y:90,width:844,height:844),xRadius:196,yRadius:196)
        NSGraphicsContext.saveGraphicsState()
        let shadow = NSShadow()
        shadow.shadowOffset = NSSize(width:0,height:-11)
        shadow.shadowBlurRadius = 22
        shadow.shadowColor = NSColor.black.withAlphaComponent(0.32)
        shadow.set()
        back.fill()
        NSGraphicsContext.restoreGraphicsState()
        let sky = NSColor(srgbRed:0.24,green:0.8,blue:1,alpha:1)
        let base = NSColor(srgbRed:0.025,green:0.19,blue:0.58,alpha:1)
        NSGradient(starting:base,ending:sky)!.draw(in:back,angle:90)
        NSGraphicsContext.saveGraphicsState()
        back.addClip()
        NSColor.white.withAlphaComponent(0.22).setStroke()
        for i in -6...6 {
            let pos = CGFloat(i * 72 + 512)
            NSBezierPath.strokeLine(from:NSPoint(x:0,y:pos),to:NSPoint(x:1024,y:pos))
            NSBezierPath.strokeLine(from:NSPoint(x:pos,y:0),to:NSPoint(x:pos,y:1024))
        }
        NSColor.white.withAlphaComponent(0.53).setStroke()
        for width in [496,684] {
            let r = CGFloat(width/2)
            let circle = NSBezierPath(ovalIn:NSRect(x:512-r,y:512-r,width:r*2,height:r*2))
            circle.lineWidth = 3
            circle.stroke()
        }
        back.lineWidth = 9
        back.stroke()
        NSGraphicsContext.restoreGraphicsState()
        shadow.shadowBlurRadius = 32
        shadow.shadowColor = NSColor.black.withAlphaComponent(0.69)
        shadow.set()
        device.draw(in:NSRect(x:323,y:146,width:378,height:732))
        NSGraphicsContext.restoreGraphicsState()
        let filename = "icon_\(points)x\(points)" + (scale == 2 ? "@2x" : "") + ".png"
        try rep.representation(using:.png,properties:[:])!.write(to:iconset.appendingPathComponent(filename))
    }
}
