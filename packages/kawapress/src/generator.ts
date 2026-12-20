/**
 * Node.js helpers for Generator Plugins. They run only on the generator side;
 * never import this entry from a Runtime Plugin.
 * @packageDocumentation
 */
export { expandMarkdownSource, readMarkdownSource } from './compiler/markdown-source'
export type { ExpandedMarkdownSource, MarkdownSourceLocation } from './compiler/markdown-source'
export { markdownFileToPagePath, markdownFileToRoutePath } from './compiler/page-path'
export { createPageSummaryReader } from './compiler/page-summary'
export type { PageSummaryReader } from './compiler/page-summary'
export { resolveHeadingTitle } from './core/heading-title'
export type { PageSummary } from './core/page-manifest'
export { resolveVersionIndex, withoutVersion, withVersion } from './core/version'
export type { ResolvedVersionsConfig, VersionedSite } from './core/version'
export { parseGitLog, readGitLastUpdated } from './generator/git'
export type { ReadGitLastUpdatedOptions } from './generator/git'
export { loadSiteConfigFile } from './generator/load-config'
export type { LoadedSiteConfigFile } from './generator/load-config'
export { isMarkdownPage, listMarkdownPages, resolveMarkdownPageScope } from './generator/pages'
export type { MarkdownPage, MarkdownPageScope } from './generator/pages'
export { setupGeneratorPlugins } from './generator/plugin-host'
export type { GeneratorPluginHost } from './generator/plugin-host'
export { pluginPageSourcePath } from './generator/plugin-pages'
export { useRuntimeDependencies } from './generator/runtime-dependencies'
export { listSitePages, onSitePagesChange } from './generator/site-pages'
export type { SitePage } from './generator/site-pages'
