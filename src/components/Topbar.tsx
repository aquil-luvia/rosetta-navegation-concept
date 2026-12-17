import { InfoButton } from './InfoButton'

/** Wordmark de Rosetta: "Rose" en blanco + "tta" en rojo de texto. */
export function Wordmark() {
  return (
    <span className="wordmark">
      <span>
        Rose<span className="tta">tta</span>
      </span>
    </span>
  )
}

export function Topbar() {
  return (
    <header className="topbar">
      <Wordmark />
      <span className="wordmark-module">Navegación</span>
      <span className="topbar-spacer" />
      <InfoButton />
    </header>
  )
}
