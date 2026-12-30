import type { Viewer } from '@/lib/auth/account';
import { getDatabase } from '@/lib/database/database';
import * as events from './events';
import type { EventInput, PersonInput } from './input';
import * as people from './people';

/** Everything an admin can do. Each call checks again that the viewer is an active admin. */
export const admin = {
  listPeople: (viewer: Viewer) => people.listPeople(getDatabase(), viewer),
  getPerson: (viewer: Viewer, id: string) => people.getPerson(getDatabase(), viewer, id),
  addPerson: (viewer: Viewer, input: PersonInput) => people.addPerson(getDatabase(), viewer, input),
  renamePerson: (viewer: Viewer, id: string, name: string) => people.renamePerson(getDatabase(), viewer, id, name),
  createLink: (viewer: Viewer, id: string) => people.createLink(getDatabase(), viewer, id),
  setAdmin: (viewer: Viewer, id: string, isAdmin: boolean) => people.setAdmin(getDatabase(), viewer, id, isAdmin),
  setPartner: (viewer: Viewer, id: string, partnerId: string | null) =>
    people.setPartner(getDatabase(), viewer, id, partnerId),
  listAvailablePartners: (viewer: Viewer, id?: string) => people.listAvailablePartners(getDatabase(), viewer, id),
  setActive: (viewer: Viewer, id: string, active: boolean) => people.setActive(getDatabase(), viewer, id, active),
  getEventSettings: (viewer: Viewer, id: string) => events.getEventSettings(getDatabase(), viewer, id),
  addEvent: (viewer: Viewer, input: EventInput) => events.addEvent(getDatabase(), viewer, input),
  changeEvent: (viewer: Viewer, id: string, input: EventInput) => events.changeEvent(getDatabase(), viewer, id, input),
  setArchived: (viewer: Viewer, id: string, archived: boolean) =>
    events.setArchived(getDatabase(), viewer, id, archived),
  deleteEvent: (viewer: Viewer, id: string) => events.deleteEvent(getDatabase(), viewer, id),
};

export type { EventSettings } from './events';
export { eventSchema, idSchema, parseInput, personSchema, type EventInput, type PersonInput } from './input';
export type { Person, PersonName } from './people';
export type { AdminResult } from './result';
