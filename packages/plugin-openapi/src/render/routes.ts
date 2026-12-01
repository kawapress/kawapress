import type { OpenApiModel } from '../types'

/** Where the pages of one locale live. Links are site-relative, without `base`. */
export interface OpenApiLinks {
  overview: string
  changes: string
  resource: (name: string) => string | undefined
  operation: (id: string) => string | undefined
  model: (name: string) => string | undefined
  journey: (id: string) => string | undefined
}

export function createOpenApiLinks(model: OpenApiModel, prefix: string, route: string): OpenApiLinks {
  const base = `${prefix}${route}`
  const resources = new Map(model.resources.map(resource => [resource.name, resource.slug]))
  const operations = new Map(model.operations.map(operation => [operation.id, `${resources.get(operation.resource)}/${operation.slug}`]))
  const models = new Set(model.schemas.map(entry => entry.name))
  const journeys = new Map(model.workflows.map(workflow => [workflow.id, workflow.slug]))
  return {
    overview: base,
    changes: `${base}changes`,
    resource: name => (resources.has(name) ? `${base}${resources.get(name)}/` : undefined),
    operation: id => (operations.has(id) ? `${base}${operations.get(id)}` : undefined),
    model: name => (models.has(name) ? `${base}models/${modelSlug(name)}` : undefined),
    journey: id => (journeys.has(id) ? `${base}journeys/${journeys.get(id)}` : undefined),
  }
}

/** The same links with the site base in front, for HTML. */
export function withBaseLinks(links: OpenApiLinks, withBase: (path: string) => string): OpenApiLinks {
  const wrap = (fn: (key: string) => string | undefined) => (key: string): string | undefined => {
    const href = fn(key)
    return href === undefined ? undefined : withBase(href)
  }
  return {
    overview: withBase(links.overview),
    changes: withBase(links.changes),
    resource: wrap(links.resource),
    operation: wrap(links.operation),
    model: wrap(links.model),
    journey: wrap(links.journey),
  }
}

/** Path segment of a model page: the name, with `/` (which cannot be in a segment) replaced. */
export function modelSlug(name: string): string {
  return name.replaceAll('/', '-')
}
