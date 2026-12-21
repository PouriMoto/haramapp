/** آدرس جاسازی آپارات؛ `autoplay` فقط وقتی کاربر خودش لمس کرده (سیاست مرورگرها) */
export function aparatEmbed(hash: string, autoplay = false): string {
  return `https://www.aparat.com/video/video/embed/videohash/${hash}/vt/frame${autoplay ? '?autoplay=true' : ''}`
}
