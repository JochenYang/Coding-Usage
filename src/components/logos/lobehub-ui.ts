/**
 * `@lobehub/icons`' Avatar and Combine variants import `Center` and `Flexbox`
 * from the `@lobehub/ui` barrel, and that barrel re-exports the whole kit —
 * streamdown, katex, react-markdown, MDX — whose CSS-in-JS registers styles at
 * import time, so Rollup cannot drop it: ~1.5 MB in the entry chunk for two
 * flex helpers. Both Vite configs alias the bare specifier (exactly, not its
 * subpaths) to this module, so those imports resolve to the three Flex files
 * they need. If icons ever import another symbol from the kit, the build fails
 * loudly here ("X is not exported by lobehub-ui.ts") instead of the bundle
 * silently growing again.
 *
 * The relative paths are deliberate: the kit's `exports` map does not expose
 * `./es/*`, so the deep specifiers are unresolvable, and copying its files into
 * src would be vendoring a package.
 */
export { default as Center } from '../../../node_modules/@lobehub/ui/es/Flex/Center.mjs'
export { default as Flexbox } from '../../../node_modules/@lobehub/ui/es/Flex/FlexBasic.mjs'
