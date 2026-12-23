import { distanceToTrail } from './treasureContent.js'

// The painted banks follow the trail network, with a narrow strip of shallows.
export const isWater = (point, trails) => !trails.some((trail) => distanceToTrail(point, trail) <= trail.width + 5)

export const mapUrl = (theme) => new URL(`../assets/treasure/map-${theme}.webp`, import.meta.url).href
