import type { Category, CategorySection } from '../api/finance'
import { categoryLabel } from './categoryLabel'
import { compareCategorySections, sectionLabel } from './categoryOrder'

export type CategoryGroup = {
  groupId: string
  groupName: string
  section: CategorySection
  /** Plain name used only to keep subgroups alphabetical, ignoring the display number. */
  sortName: string
  items: Category[]
}

/**
 * Groups analytical options under their synthetic (Group) parent.
 * Group/Root accounts passed in `options` appear as selectable items under their section label
 * (used by the Conta filter: Orçamento, Renda, Despesa…).
 */
export function groupCategories(options: Category[], tree: Category[]): CategoryGroup[] {
  const byId = new Map(tree.map((account) => [account.id, account]))
  const groups = new Map<string, CategoryGroup>()

  for (const account of options) {
    if (account.level !== 'Analytical') {
      const groupId = `filter-${account.section}-${account.id}`
      const groupName = sectionLabel(account.section)
      const existing = groups.get(groupId)
      if (existing) {
        existing.items.push(account)
      } else {
        groups.set(groupId, {
          groupId,
          groupName,
          section: account.section,
          sortName: account.name,
          items: [account],
        })
      }
      continue
    }

    const parent = account.parentId ? byId.get(account.parentId) : undefined
    const groupId = parent?.id ?? `section-${account.section}`
    const groupName = parent ? categoryLabel(parent) : sectionLabel(account.section)
    const existing = groups.get(groupId)
    if (existing) {
      existing.items.push(account)
    } else {
      groups.set(groupId, {
        groupId,
        groupName,
        section: account.section,
        sortName: parent?.name ?? account.name,
        items: [account],
      })
    }
  }

  return [...groups.values()]
    .map((group) => ({
      ...group,
      items: [...group.items].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    }))
    .sort(
      (a, b) =>
        compareCategorySections(a.section, b.section) || a.sortName.localeCompare(b.sortName, 'pt-BR'),
    )
}

export type CategoryTreeNode = {
  account: Category
  depth: number
  children: CategoryTreeNode[]
}

/** Full parent/child tree. A node hangs off its parent when that parent is also in the list. */
export function buildCategoryTree(options: Category[]): CategoryTreeNode[] {
  const ids = new Set(options.map((account) => account.id))
  const byParent = new Map<string | null, Category[]>()
  for (const account of options) {
    const parentId = account.parentId && ids.has(account.parentId) ? account.parentId : null
    const bucket = byParent.get(parentId) ?? []
    bucket.push(account)
    byParent.set(parentId, bucket)
  }

  const sort = (a: Category, b: Category) =>
    compareCategorySections(a.section, b.section) ||
    a.sortOrder - b.sortOrder ||
    a.name.localeCompare(b.name, 'pt-BR')

  function walk(parentId: string | null, depth: number): CategoryTreeNode[] {
    return [...(byParent.get(parentId) ?? [])].sort(sort).map((account) => ({
      account,
      depth,
      children: walk(account.id, depth + 1),
    }))
  }

  return walk(null, 0)
}

export function flattenSelectable(nodes: CategoryTreeNode[]): Category[] {
  const items: Category[] = []
  function walk(list: CategoryTreeNode[]) {
    for (const node of list) {
      if (node.account.level === 'Analytical') {
        items.push(node.account)
      }
      walk(node.children)
    }
  }
  walk(nodes)
  return items
}

export function filterCategoryTree(nodes: CategoryTreeNode[], query: string): CategoryTreeNode[] {
  const normalized = query.trim().toLocaleLowerCase('pt-BR')
  if (!normalized) {
    return nodes
  }

  function keep(node: CategoryTreeNode): CategoryTreeNode | null {
    const children = node.children.map(keep).filter((child): child is CategoryTreeNode => child !== null)
    const self = categoryLabel(node.account).toLocaleLowerCase('pt-BR').includes(normalized)
    if (!self && children.length === 0) {
      return null
    }
    return { ...node, children: self ? node.children : children }
  }

  return nodes.map(keep).filter((node): node is CategoryTreeNode => node !== null)
}

export function filterCategoryGroups(groups: CategoryGroup[], query: string): CategoryGroup[] {
  const normalized = query.trim().toLocaleLowerCase('pt-BR')
  if (!normalized) {
    return groups
  }

  return groups
    .map((group) => {
      const groupMatch = group.groupName.toLocaleLowerCase('pt-BR').includes(normalized)
      const items = groupMatch
        ? group.items
        : group.items.filter((item) => categoryLabel(item).toLocaleLowerCase('pt-BR').includes(normalized))
      return items.length > 0 ? { ...group, items } : null
    })
    .filter((group): group is CategoryGroup => group !== null)
}
