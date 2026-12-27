import AppKit
import ImageIO

/// Optional local artwork never becomes part of the app bundle or source tree.
enum Artwork {
    static let key = "UserArtwork"
    static let firstPage = [
        "messages", "calendar", "photos", "camera", "videos", "youtube", "maps", "weather",
        "notes", "reminders", "clock", "gamecenter", "newsstand", "itunes", "appstore", "settings",
        "phone", "mail", "safari", "music"
    ]
    static let names = Set(firstPage + ["contacts","stocks","calculator","compass","voicememos","wallpaper"])
    static var saved: [String:Data] {
        UserDefaults.standard.dictionary(forKey:key) as? [String:Data] ?? [:]
    }

    static func png(_ url: URL, screen: Bool) -> CGImage? {
        guard let source = CGImageSourceCreateWithURL(url as CFURL,nil),
              CGImageSourceGetType(source) as String? == "public.png",
              let metadata = CGImageSourceCopyPropertiesAtIndex(source,0,nil) as? [CFString:Any],
              let width = metadata[kCGImagePropertyPixelWidth] as? Int,
              let height = metadata[kCGImagePropertyPixelHeight] as? Int else { return nil }
        if screen {
            guard width == 640 && height == 960 else { return nil }
        } else {
            guard width == height && (width == 114 || width == 57) else { return nil }
        }
        return CGImageSourceCreateImageAtIndex(source,0,nil)
    }

    static func importFiles(_ urls: [URL], screenshot: Bool) -> [String:Data] {
        var result = [String:Data]()
        func save(_ image: CGImage, _ id: String) {
            result[id] = NSBitmapImageRep(cgImage:image).representation(using:.png,properties:[:])
        }
        if screenshot {
            guard let url = urls.first, let image = png(url,screen:true) else { return [:] }
            // Only the static glyphs are needed. Leave the status bar, wallpaper,
            // application labels and the dynamic Calendar date out of the import.
            for (i,id) in firstPage.enumerated() where id != "calendar" {
                let x = [34,186,340,492][i%4], y = [66,242,418,594,804][i/4]
                if let icon = image.cropping(to:CGRect(x:x,y:y,width:114,height:114)) { save(icon,id) }
            }
        } else {
            for url in urls where url.pathExtension.lowercased() == "png" {
                let id = url.deletingPathExtension().lastPathComponent.lowercased()
                    .replacingOccurrences(of:"@2x",with:"").replacingOccurrences(of:" ",with:"")
                guard names.contains(id), let image = png(url,screen:id == "wallpaper") else { continue }
                save(image,id)
            }
        }
        return result
    }
}
