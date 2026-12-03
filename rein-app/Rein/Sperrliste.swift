import Foundation

/// Zusaetzlich zu Apples eingebautem Erwachsenen-Filter (der schon
/// zehntausende Porno-Seiten kennt) werden diese Domains gesperrt.
/// Apple erlaubt maximal 50 Eintraege – deshalb hier knapp darunter.
enum Sperrliste {

    /// Diese KI-Dienste bleiben IMMER erlaubt.
    static let erlaubt: [String] = [
        "claude.ai", "anthropic.com",
        "chatgpt.com", "chat.openai.com", "openai.com",
        "gemini.google.com",
    ]

    /// KI-Chatbots / KI-"Freundinnen" / Rollenspiel-Bots.
    static let kiChatbots: [String] = [
        "character.ai", "beta.character.ai", "janitorai.com", "crushon.ai",
        "spicychat.ai", "chub.ai", "venus.chub.ai", "candy.ai", "replika.com",
        "nomi.ai", "kindroid.ai", "chai-research.com", "talkie-ai.com",
        "polybuzz.ai", "joyland.ai", "muah.ai", "ourdream.ai", "dreamgf.ai",
        "girlfriendgpt.com", "sakura.fm", "moescape.ai", "figgs.ai",
        "botify.ai", "saucy.ai", "kupid.ai", "nastia.ai", "promptchan.com",
        "soulgen.net", "pephop.ai", "agnai.chat", "poe.com", "pi.ai",
        "perplexity.ai", "grok.com", "chat.deepseek.com", "chat.mistral.ai",
        "copilot.microsoft.com", "huggingface.co",
    ]

    /// Ein paar grosse Seiten doppelt abgesichert (Apple-Filter blockt sie schon).
    static let pornoExtra: [String] = [
        "pornhub.com", "xvideos.com", "xnxx.com", "xhamster.com",
        "onlyfans.com", "redgifs.com", "rule34.xxx", "stripchat.com",
        "chaturbate.com",
    ]

    static var gesperrt: [String] {
        Array(Set(kiChatbots + pornoExtra)).sorted().prefix(50).map { $0 }
    }
}
