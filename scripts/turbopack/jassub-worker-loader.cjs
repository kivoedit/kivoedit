/**
 * Build-time fix for jassub's worker (the live preview's caption renderer). The worker loads libass's WebAssembly glue
 * at runtime with `import(url)`, and its "leave this import alone" comment ended up inside a helper call
 * (`import(__rewriteRelativeImportExtension(/* webpackIgnore *\/ url))`), where no bundler sees it: the bundler then
 * replaces the import with a stub that throws "Cannot find module". This puts the comment where it counts.
 */
module.exports = function jassubWorkerLoader(source) {
  const from = "import(__rewriteRelativeImportExtension(";
  if (!source.includes(from)) throw new Error("jassub-worker-loader: the dynamic import changed; check the jassub version");
  return source.replace(from, "import(/* turbopackIgnore: true */ /* webpackIgnore: true */ __rewriteRelativeImportExtension(");
};
