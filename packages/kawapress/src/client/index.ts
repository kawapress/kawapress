/// <reference path="./types/global-components.d.ts" />
/// <reference path="./types/virtual-modules.d.ts" />

/**
 * Composables and components for code that runs in the browser and while pages are rendered on the server: themes, Runtime Plugins and Vue components used in Markdown.
 * @packageDocumentation
 */

export { withBase, withoutBase } from '../core/base'
export { resolveLocaleIndex } from '../core/locale'
export { OUTLET_NAMES } from '../core/outlet'
export type { OutletItem, OutletName, OutletRegistry } from '../core/outlet'
export type { Route, RouteGuard, RouteHook, Router } from '../core/router'
export { resolveLogoImage } from '../core/theme-fields'
export { resolveVersionIndex, withoutVersion, withVersion } from '../core/version'
export type { VersionLink } from '../core/version-links'
export type { WebMcpTool } from '../core/webmcp'
export { useAppearance } from './appearance'
export type { Appearance } from './appearance'
export { default as ClientOnly } from './components/ClientOnly'
/**
 * Renders an outlet: the theme's own content with the items plugins placed before and after it.
 * @category Client
 */
export { default as KawaOutlet } from './components/KawaOutlet.vue'
export { useLocale, usePageData, useSite, useThemeConfig } from './composables'
export type { LocaleContext } from './composables'
export { PLATFORM_DETECTION_SCRIPT, usePlatformAttribute } from './platform'
export { useRoute, useRouter } from './router/injection'
export { default as RouterLink } from './router/RouterLink'
export { default as RouterView } from './router/RouterView'
export { useVersion } from './use-version'
export type { VersionContext } from './use-version'
export { useWebMcpTool } from './webmcp/use-webmcp-tool'
