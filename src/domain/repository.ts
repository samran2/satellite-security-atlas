import { t } from '../i18n.ts'
import { emptyWorkspace, migrateWorkspace, validateWorkspace } from './workspace.ts'
import type { Workspace } from './schema.ts'

const storeName = 'local'
const workspaceKey = 'workspace'

interface Repository {
  read: () => Promise<Workspace>
  update: (apply: (workspace: Workspace) => Workspace, revision?: number) => Promise<Workspace>
  close: () => void
}

export function openRepository(name = 'kiertorata-lokikirja', factory?: IDBFactory): Promise<Repository> {
  return new Promise((resolve, reject) => {
    let request: IDBOpenDBRequest
    try {
      const storage = factory ?? globalThis.indexedDB
      if (!storage) { reject(new Error(t('Paikallinen tallennus ei ole käytettävissä.'))); return }
      request = storage.open(name, 2)
    }
    catch (cause) { reject(new Error(t('Paikallinen tallennus ei avaudu.'), { cause })); return }
    let upgradeError: unknown
    let blocked = false
    request.onblocked = () => {
      blocked = true
      reject(new Error(t('Toinen välilehti käyttää aiempaa tallennusversiota. Sulje se ja lataa tämä sivu uudelleen.')))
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
    request.onerror = () => reject(upgradeError ?? new Error(t('Paikallinen tallennus ei avaudu.'), { cause: request.error }))
    request.onsuccess = () => {
      const db = request.result
      if (blocked) { db.close(); return }
      db.onversionchange = () => db.close()
      resolve({
        close: () => db.close(),
        read: () => new Promise((resolveRead, rejectRead) => {
          const transaction = db.transaction(storeName, 'readonly')
          const get = transaction.objectStore(storeName).get(workspaceKey)
          get.onerror = () => rejectRead(new Error(t('Paikallista tallennusta ei voitu lukea.'), { cause: get.error }))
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
              if (revision !== undefined && previous.revision !== revision) throw new Error(t('Paikallinen aineisto on muuttunut. Avaa tuonnin esikatselu uudelleen.'))
              const next = apply(previous)
              result = next === previous ? previous : validateWorkspace({ ...next, revision: previous.revision + 1 })
              if (result !== previous) store.put(result, workspaceKey)
            } catch (error) {
              failure = error
              transaction.abort()
            }
          }
          transaction.oncomplete = () => resolveUpdate(result)
          transaction.onabort = () => rejectUpdate(failure ?? new Error(t('Tallennus keskeytyi.'), { cause: transaction.error }))
          transaction.onerror = () => rejectUpdate(new Error(t('Paikallinen tallennus epäonnistui.'), { cause: transaction.error }))
        }),
      })
    }
  })
}
