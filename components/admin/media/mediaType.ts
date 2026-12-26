export function isImage(url: string): boolean {
  return /\.(png|jpe?g|gif|webp|avif|svg)(\?|#|$)/i.test(url)
}

export function isVideo(url: string): boolean {
  return /\.(webm|mp4|mov|m4v|ogv)(\?|#|$)/i.test(url)
}
