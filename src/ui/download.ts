export function saveJson(filename: string, value: string) {
  const uri = URL.createObjectURL(new Blob([value], { type: 'application/json' }))
  const anchor = document.createElement('a')
  anchor.href = uri
  anchor.download = filename
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(uri), 1000)
}
