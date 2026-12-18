import { domToPng } from 'modern-screenshot'

export async function capturePng(element: HTMLElement): Promise<string> {
  const animations = typeof element.getAnimations === 'function'
    ? element.getAnimations({ subtree: true })
    : []

  if (animations.length > 0) {
    await Promise.allSettled(animations.map(animation => animation.finished))
  }

  return domToPng(element, {
    scale: 2,
    backgroundColor: '#17131f',
    style: { margin: '0' },
  })
}

export async function savePng(element: HTMLElement, filename: string): Promise<void> {
  const dataUrl = await capturePng(element)
  const link = document.createElement('a')

  link.download = filename
  link.href = dataUrl
  link.click()
}
