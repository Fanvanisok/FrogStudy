import { openDB, type DBSchema } from 'idb'

export type OutboxOperation =
  | { kind: 'pause'; sessionId: string; occurredAt: string }
  | { kind: 'resume'; sessionId: string; occurredAt: string }
  | { kind: 'complete'; sessionId: string; occurredAt: string; note: string }

interface OutboxEntry { id?: number; createdAt: string; operation: OutboxOperation }

interface FrogStudyDb extends DBSchema {
  cache: { key: string; value: unknown }
  outbox: { key: number; value: OutboxEntry; indexes: { 'by-created-at': string } }
}

const DB_NAME = 'frog-study-cache'
let dbPromise: ReturnType<typeof openDB<FrogStudyDb>> | null = null

function available() { return typeof indexedDB !== 'undefined' }
function db() {
  if (!available()) return null
  dbPromise ??= openDB<FrogStudyDb>(DB_NAME, 1, {
    upgrade(database) {
      database.createObjectStore('cache')
      const outbox = database.createObjectStore('outbox', { keyPath: 'id', autoIncrement: true })
      outbox.createIndex('by-created-at', 'createdAt')
    },
  })
  return dbPromise
}

export async function putCache<T>(key: string, value: T) { const database = db(); if (database) await (await database).put('cache', value, key) }
export async function getCache<T>(key: string): Promise<T | null> { const database = db(); return database ? ((await (await database).get('cache', key)) as T | undefined) ?? null : null }
export async function addOutboxOperation(operation: OutboxOperation) { const database = db(); if (database) await (await database).add('outbox', { createdAt: new Date().toISOString(), operation }) }
export async function listOutbox() { const database = db(); return database ? await (await database).getAllFromIndex('outbox', 'by-created-at') : [] }
export async function removeOutboxEntry(id: number) { const database = db(); if (database) await (await database).delete('outbox', id) }
export async function outboxCount() { const database = db(); return database ? await (await database).count('outbox') : 0 }
