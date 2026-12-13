export const battleArt = Object.fromEntries(
  Object.entries(import.meta.glob('../assets/hide-and-boom/*.webp', { eager: true, import: 'default' }))
    .map(([path, url]) => [path.split('/').at(-1).replace('.webp', ''), url]),
)
