import WidgetKit
import SwiftUI

struct MrBrainWidgetData: Codable {
    var firstName: String = "Explorer"
    var latestScore: Int = 0
    var total: Int = 10
    var category: String = ""
    var stars: Int = 0
    var signedIn: Bool = false
}

struct MrBrainEntry: TimelineEntry {
    let date: Date
    let data: MrBrainWidgetData
}

struct MrBrainProvider: TimelineProvider {
    private func loadData() -> MrBrainWidgetData {
        guard let defaults = UserDefaults(suiteName: "group.com.mrbrain.app"),
              let json = defaults.string(forKey: "widget_data"),
              let raw = json.data(using: .utf8),
              let decoded = try? JSONDecoder().decode(MrBrainWidgetData.self, from: raw) else {
            return MrBrainWidgetData()
        }
        return decoded
    }

    func placeholder(in context: Context) -> MrBrainEntry {
        MrBrainEntry(date: Date(), data: MrBrainWidgetData(firstName: "Aarav", latestScore: 8, total: 10, category: "Alphabets", stars: 3, signedIn: true))
    }

    func getSnapshot(in context: Context, completion: @escaping (MrBrainEntry) -> Void) {
        completion(MrBrainEntry(date: Date(), data: loadData()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<MrBrainEntry>) -> Void) {
        let entry = MrBrainEntry(date: Date(), data: loadData())
        let nextUpdate = Calendar.current.date(byAdding: .minute, value: 30, to: Date()) ?? Date().addingTimeInterval(1800)
        completion(Timeline(entries: [entry], policy: .after(nextUpdate)))
    }
}

struct MrBrainWidgetEntryView: View {
    @Environment(\.widgetFamily) var family
    var entry: MrBrainProvider.Entry

    private let brandPurple = Color(red: 106/255, green: 27/255, blue: 154/255)
    private let brandYellow = Color(red: 1.0, green: 200/255, blue: 0.0)

    var body: some View {
        ZStack {
            brandPurple
            if family == .systemSmall {
                VStack(spacing: 8) {
                    Image(systemName: "brain.head.profile")
                        .font(.system(size: 30, weight: .bold))
                        .foregroundColor(.white)
                    Text(entry.data.signedIn ? "Mr.Brain" : "Sign in to play")
                        .font(.caption.bold())
                        .foregroundColor(.white)
                        .lineLimit(1)
                    Link(destination: URL(string: "mrbrain://quiz")!) {
                        Text("Play")
                            .font(.caption.bold())
                            .foregroundColor(brandPurple)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 6)
                            .background(brandYellow)
                            .cornerRadius(12)
                    }
                }
                .padding(12)
            } else {
                VStack(alignment: .leading, spacing: 10) {
                    HStack(spacing: 10) {
                        Image(systemName: "brain.head.profile")
                            .font(.system(size: 28, weight: .bold))
                            .foregroundColor(.white)
                        VStack(alignment: .leading, spacing: 2) {
                            if entry.data.signedIn {
                                Text("\(entry.data.latestScore) / \(entry.data.total) \(String(repeating: "★", count: min(3, max(0, entry.data.stars))))")
                                    .font(.headline.bold())
                                    .foregroundColor(brandYellow)
                                Text(entry.data.category.isEmpty ? "Ready to play!" : entry.data.category)
                                    .font(.caption)
                                    .foregroundColor(.white)
                            } else {
                                Text("Sign in to play")
                                    .font(.headline.bold())
                                    .foregroundColor(brandYellow)
                                Text("Tap to open Mr.Brain")
                                    .font(.caption)
                                    .foregroundColor(.white)
                            }
                        }
                        Spacer()
                    }
                    HStack(spacing: 8) {
                        Link(destination: URL(string: "mrbrain://quiz")!) {
                            Text("Start Quiz")
                                .font(.caption.bold())
                                .foregroundColor(brandPurple)
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 7)
                                .background(brandYellow)
                                .cornerRadius(12)
                        }
                        Link(destination: URL(string: "mrbrain://history")!) {
                            Text("History")
                                .font(.caption.bold())
                                .foregroundColor(brandPurple)
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 7)
                                .background(brandYellow)
                                .cornerRadius(12)
                        }
                    }
                }
                .padding(14)
            }
        }
        .widgetURL(URL(string: "mrbrain://home"))
    }
}

@main
struct MrBrainWidget: Widget {
    let kind: String = "MrBrainWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: MrBrainProvider()) { entry in
            MrBrainWidgetEntryView(entry: entry)
        }
        .configurationDisplayName("Mr.Brain")
        .description("Quickly jump into your next quiz or check your latest score.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}
