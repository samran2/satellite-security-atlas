export function saveJson(filename: string, value: string) {
  saveBlob(filename, new Blob([value], { type: 'application/json' }))
}

export function saveBlob(filename: string, data: Blob) {
  const uri = URL.createObjectURL(data)
  const anchor = document.createElement('a')
  anchor.href = uri
  anchor.download = filename
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(uri), 10_000)
}
