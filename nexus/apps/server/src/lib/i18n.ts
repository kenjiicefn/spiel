// Server-Fehlermeldungen: Deutsch ist die Quelltext-Sprache; für Englisch gibt es eine Tabelle der häufigsten Meldungen
// (Anmeldung, Rechte, Standardfehler). Nicht übersetzte Meldungen bleiben deutsch.
export const EN_ERRORS: Record<string, string> = {
  "Nicht angemeldet": "Not signed in",
  "Keine Berechtigung": "You don't have permission",
  "Nicht gefunden": "Not found",
  "Interner Fehler": "Internal error",
  "Benutzername oder Passwort falsch": "Wrong username or password",
  "Benutzername ist vergeben": "That username is taken",
  "Dieser Benutzername ist reserviert": "That username is reserved",
  "Passwort falsch": "Wrong password",
  "Altes Passwort falsch": "Old password is wrong",
  "2FA-Code falsch": "Wrong 2FA code",
  "Code falsch": "Wrong code",
  "Registrierung ist geschlossen – du brauchst einen gültigen Einladungslink": "Registration is closed – you need a valid invite link",
  "Einladung ungültig oder abgelaufen": "Invite invalid or expired",
  "Einladung ungültig": "Invite invalid",
  "Einladung nicht gefunden": "Invite not found",
  "Du bist kein Mitglied dieses Servers": "You are not a member of this server",
  "Du wurdest von diesem Server gebannt": "You have been banned from this server",
  "Server nicht gefunden": "Server not found",
  "Kanal nicht gefunden": "Channel not found",
  "Mitglied nicht gefunden": "Member not found",
  "Rolle nicht gefunden": "Role not found",
  "Datei nicht gefunden": "File not found",
  "Kanal ist archiviert": "Channel is archived",
  "Nur Moderatoren können hier posten": "Only moderators can post here",
  "Leere Nachricht": "Empty message",
  "Einstellungen zu groß": "Settings too large",
  "Nur der Besitzer kann den Server löschen": "Only the owner can delete the server",
  "Der Besitzer kann nicht entfernt werden": "The owner can't be removed",
  "Der Besitzer kann nicht moderiert werden": "The owner can't be moderated",
  "Du kannst keine Rechte vergeben, die du selbst nicht hast": "You can't grant permissions you don't have yourself",
  "Dieses Mitglied steht auf oder über deiner höchsten Rolle": "This member is at or above your highest role",
  "Zu viele Anfragen – gleich nochmal versuchen": "Too many requests – try again in a moment",
  "Ungültiges Datum": "Invalid date",
  "Ungültiger Anhang": "Invalid attachment",
  "Diese Umfrage ist beendet": "This poll has ended",
  "Das Passwort kann nicht mit einem API-Token geändert werden": "The password can't be changed with an API token",
  "Das ist schon dein Benutzername": "That's already your username",
  "Verbinde zuerst dein Claude-Abo": "Connect your Claude subscription first",
};
export function acceptsEnglish(h: unknown): boolean {
  const first = String(h ?? "").split(",")[0]?.trim().toLowerCase() ?? "";
  return first.startsWith("en");
}
export function localizeError(message: string, acceptLanguage: unknown): string {
  return acceptsEnglish(acceptLanguage) ? (EN_ERRORS[message] ?? message) : message;
}
