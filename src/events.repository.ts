export interface EventRecord {
    id: number;
    title: string;
}
export interface EventsRepository {
    findById(id: number): Promise<EventRecord | null>;
}
export function makeEventsRepository(): EventsRepository {
    const rows = [{ id: 1, title: 'Web workshop' }, { id: 2, title: 'API study group' }];
    return { async findById(id) { const event = rows.find(e => e.id === id); return event ? { ...event } : null; } };
}
