const DIST_ROOT = new URL("../.test-dist/src/", import.meta.url);

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/")) {
    const url = new URL(specifier.slice(2), DIST_ROOT);
    if (!url.pathname.endsWith(".js")) {
      url.pathname += ".js";
    }
    return nextResolve(url.href, context);
  }
  if (
    (specifier.startsWith("./") || specifier.startsWith("../")) &&
    context.parentURL?.includes("/.test-dist/") &&
    !specifier.endsWith(".js")
  ) {
    return nextResolve(
      new URL(`${specifier}.js`, context.parentURL).href,
      context,
    );
  }
  return nextResolve(specifier, context);
}
