/** Error en ámbar, siempre con icono (en Rosetta el rojo es acción, no error). */
export function ErrorNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="panel-error" role="alert">
      <span className="icon-warn" aria-hidden />
      <span>{children}</span>
    </p>
  )
}
