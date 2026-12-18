// Rollen-Hierarchie (wie Discord): Niemand bearbeitet, verschiebt oder vergibt Rollen auf oder über seiner höchsten Rolle.
// Der Server-Besitzer darf alles. Reine Funktionen, damit sie testbar sind.

export interface RolePos { id: string; position: number; is_everyone?: boolean }

/** Höchste Rollenposition eines Mitglieds (Besitzer: unendlich). */
export function topPosition(isOwner: boolean, memberRoles: { position: number }[]): number {
  if (isOwner) return Infinity;
  return memberRoles.reduce((m, r) => Math.max(m, r.position), 0);
}

/** Darf jemand mit dieser höchsten Position eine Rolle an `position` bearbeiten/vergeben? @everyone (0) nur mit eigener Rolle darüber. */
export const canManageRole = (myTop: number, position: number) => position < myTop;

/** Neue Rechte dürfen nur Bits enthalten, die man selbst hat (bestehende Bits bleiben unangetastet). */
export function grantsOnlyOwn(myPerms: number, before: number, after: number): boolean {
  const added = after & ~before;
  return (added & ~myPerms) === 0;
}

/**
 * Neue Reihenfolge (ids von oben nach unten, ohne @everyone) prüfen und in Positionen umrechnen.
 * Rollen auf/über der eigenen höchsten Position müssen oben in ihrer bisherigen Reihenfolge bleiben.
 * Gibt { positions } oder { error } zurück.
 */
export function planReorder(current: RolePos[], order: string[], myTop: number): { positions?: Record<string, number>; error?: string } {
  const roles = current.filter((r) => !r.is_everyone);
  const ids = new Set(roles.map((r) => r.id));
  if (order.length !== roles.length || new Set(order).size !== order.length || order.some((id) => !ids.has(id)))
    return { error: "Die Liste muss jede Rolle genau einmal enthalten" };
  const byId = new Map(roles.map((r) => [r.id, r]));
  const locked = roles.filter((r) => !canManageRole(myTop, r.position));
  if (locked.length) {
    const head = order.slice(0, locked.length);
    if (head.some((id) => canManageRole(myTop, byId.get(id)!.position))) return { error: "Rollen über deiner höchsten Rolle kannst du nicht verschieben" };
    for (let i = 1; i < head.length; i++) if (byId.get(head[i - 1])!.position < byId.get(head[i])!.position) return { error: "Rollen über deiner höchsten Rolle kannst du nicht verschieben" };
  }
  const positions: Record<string, number> = {};
  const n = order.length;
  order.forEach((id, i) => { positions[id] = n - i; });
  // Positionen der gesperrten Rollen dürfen nicht unter die neue Position einer verwalteten Rolle fallen – durch die Kopf-Regel garantiert.
  return { positions };
}
