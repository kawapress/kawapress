/**
 * The core of KawaPress: the site config, the plugin APIs, data loaders and the types they share. Import it in `kawapress.config.ts`, in plugins and in data loader files.
 * @packageDocumentation
 */

export { defineConfig, definePreset } from './api/config'
export type { KawapressConfig, KawapressPreset } from './api/config'
export { createContentLoader, defineLoader } from './api/data'
export type {
  ContentData,
  ContentExcerpt,
  ContentExcerptFile,
  ContentLoader,
  ContentLoaderOptions,
  DataLoader,
  DataLoaderConfig,
  DataLoaderContext,
  DataLoaderGlobOptions,
  DataLoaderOptions,
  TrackedDataLoader,
  WatchDataLoader,
} from './api/data'
export { createMarkdownRenderer } from './api/markdown-renderer'
export type { MarkdownRendererOptions } from './api/markdown-renderer'
export { definePlugin, defineRuntimePlugin } from './api/plugin'
export type {
  BuildArtifactsContext,
  GeneratorPluginAPI,
  GeneratorPluginHandler,
  GeneratorPluginSetup,
  KawaPressPlugin,
  MaybePromise,
  PageBuildArtifact,
  PageDataContext,
  PageDataHandler,
  PageOrigin,
  RuntimePlugin,
  RuntimePluginAPI,
  RuntimePluginHandler,
  RuntimePluginSetup,
} from './api/plugin'
export type {
  PluginPageContent,
  PluginPagesContext,
  PluginPagesGenerator,
  PluginPagesSource,
  RouteParams,
} from './api/plugin-pages'
export { useMarkdownItPlugin } from './compiler/markdown-it-compat'
export type { MarkdownItPluginHost } from './compiler/markdown-it-compat'
export { addPageComponent } from './compiler/page-components'
export type { PageComponent, PageComponentEnv } from './compiler/page-components'
export { withBase, withoutBase } from './core/base'
export { findDeadLinks, findPageDeadLinks, formatDeadLink } from './core/dead-links'
export type {
  DeadLink,
  DeadLinkConfig,
  DeadLinkIgnore,
  DeadLinkReason,
  DeadLinkSite,
  LinkRecord,
  PageLinks,
  ResolvedDeadLinkConfig,
} from './core/dead-links'
export * from './core/extension-points'
export { normalizeFrontmatterSource } from './core/frontmatter'
export type {
  FrontmatterConfig,
  FrontmatterIssue,
  FrontmatterSchema,
  FrontmatterTypo,
  StandardSchemaIssue,
  StandardSchemaProps,
  StandardSchemaResult,
  StandardSchemaV1,
} from './core/frontmatter-schema'
export type { HeadAttrs, HeadConfig, HeadTag } from './core/head'
export { resolveHeadingTitle } from './core/heading-title'
export { assertJsonSerializable, parseJson, stringifyJson } from './core/json'
export type { JsonOperationOptions } from './core/json'
export { resolveLocaleIndex } from './core/locale'
export { markdownPagePathToRoutePath } from './core/markdown-route'
export { OUTLET_NAMES } from './core/outlet'
export type {
  OutletItem,
  OutletItemInput,
  OutletName,
  OutletRegistry,
} from './core/outlet'
export { resolveDocumentTitle, resolvePageMetadata } from './core/page-metadata'
export type { PageMetadata } from './core/page-metadata'
export type { Route, RouteGuard, RouteHook, Router } from './core/router'
export type {
  LocaleConfig,
  LocaleDirection,
  LocaleLink,
  PageHeader,
  PageRewrites,
  ResolvedSiteConfig,
  ResolvedSiteData,
  SiteConfig,
  SiteData,
} from './core/site'
export { resolveLogoImage } from './core/theme-fields'
export type {
  AppearancePreference,
  FooterConfig,
  NavItem,
  SiteImage,
  SiteImageSource,
  SiteLogo,
  SiteLogoMark,
  SiteThemeableImage,
  SocialLink,
  SocialLinkIcon,
} from './core/theme-fields'
export { KAWA_DEFAULT_TOKENS, KAWA_LAYER_ORDER, KAWA_TOKEN_NAMES } from './core/tokens'
export type { KawaTokenName } from './core/tokens'
export { resolveVersionIndex, withoutVersion, withVersion } from './core/version'
export type {
  ResolvedVersion,
  ResolvedVersionsConfig,
  VersionConfig,
  VersionedSite,
  VersionsConfig,
} from './core/version'
export type { VersionLink } from './core/version-links'
export type {
  ResolvedWebMcpConfig,
  WebMcpConfig,
  WebMcpTool,
  WebMcpToolAnnotations,
  WebMcpToolExecuteContext,
} from './core/webmcp'
export type { SitePage } from './generator/site-pages'
