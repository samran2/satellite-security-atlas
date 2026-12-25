import { t } from '../i18n.ts'
import { ChevronRight, Circle, CircleCheck, CircleDashed, CircleMinus, CircleAlert, ClipboardList, Radio, Server, SatelliteDish, Box } from 'lucide-react'
import type { Asset, Status } from '../domain/mission.ts'

export const statusDetails = {
  Arvioimatta: { tone: 'neutral', icon: CircleDashed }, Puute: { tone: 'gap', icon: CircleAlert },
  Suunniteltu: { tone: 'plan', icon: ClipboardList }, Toteutettu: { tone: 'plan', icon: Circle },
  Todennettu: { tone: 'verified', icon: CircleCheck }, 'Ei sovellu': { tone: 'neutral', icon: CircleMinus },
} as const

export function StatusPill({ status }: { status: Status }) {
  const { tone, icon: Icon } = statusDetails[status]
  return <span className={`status-pill status-${tone}`}><Icon size={13} aria-hidden="true" /> {t(status)}</span>
}

export function AssetIcon({ asset, size = 17 }: { asset: Asset; size?: number }) {
  if (asset.kind === 'Maa-asema') return <SatelliteDish size={size} />
  if (asset.kind === 'Looginen palvelu') return <Server size={size} />
  if (asset.id === 'antenna' || asset.id === 'receiver') return <Radio size={size} />
  return <Box size={size} />
}

export function Chevron() { return <ChevronRight className="row-chevron" size={16} aria-hidden="true" /> }
