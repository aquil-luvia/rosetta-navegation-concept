import { InfoButton } from './InfoButton'
import { LocateButton } from './LocateButton'
import { Wordmark } from './Wordmark'

export function Topbar() {
  return (
    <header className="topbar">
      <Wordmark />
      <span className="wordmark-module">Navegación</span>
      <span className="topbar-spacer" />
      <LocateButton />
      <InfoButton />
    </header>
  )
}
