// Product collections, in the order they appear on the shop page (newest
// first). A product's `collection` column holds one of these ids; titles and
// descriptions live in messages/*.json under "Shop.collections.<id>".
export const COLLECTIONS = ['afong', 'og'] as const

export type CollectionId = (typeof COLLECTIONS)[number]

export function isCollectionId(value: string): value is CollectionId {
  return (COLLECTIONS as readonly string[]).includes(value)
}
