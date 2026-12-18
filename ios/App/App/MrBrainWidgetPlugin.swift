import Foundation
import Capacitor
import WidgetKit

@objc(MrBrainWidgetPlugin)
public class MrBrainWidgetPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "MrBrainWidgetPlugin"
    public let jsName = "MrBrainWidget"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "updateWidgetData", returnType: CAPPluginReturnPromise)
    ]

    @objc func updateWidgetData(_ call: CAPPluginCall) {
        let json = call.getString("json") ?? "{}"
        if let defaults = UserDefaults(suiteName: "group.com.mrbrain.app") {
            defaults.set(json, forKey: "widget_data")
            defaults.synchronize()
        }
        if #available(iOS 14.0, *) {
            WidgetCenter.shared.reloadAllTimelines()
        }
        call.resolve()
    }
}
