import { t } from '../i18n.ts'
import { useCallback, useEffect, useRef, useState } from 'react'
import { openRepository } from './repository.ts'
import type { Workspace } from './schema.ts'
import { emptyWorkspace } from './workspace.ts'

export function useWorkspace() {
  const [workspace, setWorkspace] = useState(emptyWorkspace)
  const [ready, setReady] = useState(false)
  const [failure, setFailure] = useState('')
  const repository = useRef<Awaited<ReturnType<typeof openRepository>> | null>(null)
  const channel = useRef<BroadcastChannel | null>(null)

  useEffect(() => {
    let unmounted = false
    try {
      if (typeof BroadcastChannel !== 'undefined') channel.current = new BroadcastChannel('kiertorata-aineisto')
    } catch { /* Local storage also works without cross-tab notifications. */ }
    const refresh = (data: Workspace) => { if (!unmounted) setWorkspace(previous => previous.revision <= data.revision ? data : previous) }
    void openRepository().then(async opened => {
      if (unmounted) { opened.close(); return }
      repository.current = opened
      refresh(await opened.read())
      if (!unmounted) setReady(true)
      if (channel.current) channel.current.onmessage = () => void opened.read().then(refresh).catch(() => undefined)
    }).catch(error => {
      if (!unmounted) setFailure(error instanceof Error && !(error instanceof DOMException)
        ? error.message : t('Selaimen paikallinen tallennus ei ole käytettävissä.'))
    })
    return () => { unmounted = true; repository.current?.close(); channel.current?.close() }
  }, [])

  const update = useCallback(async (apply: (previous: Workspace) => Workspace, revision?: number) => {
    if (!repository.current || !ready) throw new Error(t('Paikallinen tallennus ei ole käytettävissä.'))
    const data = await repository.current.update(apply, revision).catch(error => {
      if (error instanceof DOMException) throw new Error(t('Paikallinen tallennus epäonnistui.'), { cause: error })
      throw error
    })
    setWorkspace(previous => previous.revision <= data.revision ? data : previous)
    channel.current?.postMessage({ revision: data.revision })
    return data
  }, [ready])

  return { workspace, ready, failure, update }
}

export type UpdateWorkspace = ReturnType<typeof useWorkspace>['update']
