import { emptyWorkspace, migrateWorkspace, validateWorkspace } from './workspace.ts'
import type { Workspace } from './schema.ts'

const storeName = 'local'
const workspaceKey = 'workspace'

interface Repository {
  read: () => Promise<Workspace>
  update: (apply: (workspace: Workspace) => Workspace, revision?: number) => Promise<Workspace>
  close: () => void
}

export function openRepository(name = 'kiertorata-lokikirja', factory: IDBFactory = indexedDB): Promise<Repository> {
  return new Promise((resolve, reject) => {
    const request = factory.open(name, 2)
    let upgradeError: unknown
    let blocked = false
    request.onblocked = () => {
      blocked = true
      reject(new Error('Toinen välilehti käyttää aiempaa tallennusversiota. Sulje se ja lataa tämä sivu uudelleen.'))
    }
    request.onupgradeneeded = () => {
      const database = request.result
      if (!database.objectStoreNames.contains(storeName)) {
        database.createObjectStore(storeName)
        return
      }
      const transaction = request.transaction
      if (!transaction) return
      const store = transaction.objectStore(storeName)
      const old = store.get(workspaceKey)
      old.onsuccess = () => {
        if (old.result === undefined) return
        try { store.put(migrateWorkspace(old.result), workspaceKey) }
        catch (error) { upgradeError = error; transaction.abort() }
      }
    }
    request.onerror = () => reject(upgradeError ?? request.error ?? new Error('Paikallinen tallennus ei avaudu.'))
    request.onsuccess = () => {
      const db = request.result
      if (blocked) { db.close(); return }
      db.onversionchange = () => db.close()
      resolve({
        close: () => db.close(),
        read: () => new Promise((resolveRead, rejectRead) => {
          const transaction = db.transaction(storeName, 'readonly')
          const get = transaction.objectStore(storeName).get(workspaceKey)
          get.onerror = () => rejectRead(get.error)
          get.onsuccess = () => {
            try { resolveRead(get.result === undefined ? emptyWorkspace() : validateWorkspace(get.result)) }
            catch (error) { rejectRead(error) }
          }
        }),
        update: (apply, revision) => new Promise((resolveUpdate, rejectUpdate) => {
          const transaction = db.transaction(storeName, 'readwrite')
          const store = transaction.objectStore(storeName)
          const get = store.get(workspaceKey)
          let result: Workspace
          let failure: unknown
          get.onsuccess = () => {
            try {
              const previous = get.result === undefined ? emptyWorkspace() : validateWorkspace(get.result)
              if (revision !== undefined && previous.revision !== revision) throw new Error('Paikallinen aineisto on muuttunut. Avaa tuonnin esikatselu uudelleen.')
              const next = apply(previous)
              result = next === previous ? previous : validateWorkspace({ ...next, revision: previous.revision + 1 })
              if (result !== previous) store.put(result, workspaceKey)
            } catch (error) {
              failure = error
              transaction.abort()
            }
          }
          transaction.oncomplete = () => resolveUpdate(result)
          transaction.onabort = () => rejectUpdate(failure ?? transaction.error ?? new Error('Tallennus keskeytyi.'))
          transaction.onerror = () => rejectUpdate(transaction.error ?? new Error('Paikallinen tallennus epäonnistui.'))
        }),
      })
    }
  })
}
