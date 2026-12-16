# 0005. Use supported Worker middleware and verify transitive pins

Use the maintained Next.js 15 release and Edge middleware. The initial Next.js 16 build used experimental Node middleware in OpenNext and emitted a build warning. The Worker does request authorization and nonce generation in the supported middleware runtime.

The workspace pins patched versions of the archive and minifier dependencies used by deployment tooling. Next.js resolves PostCSS to the same patched release as the application. The version-specific pnpm release-age exceptions cover selected framework and authentication releases. The lockfile and vulnerability audit gate changes.

Convex generates its integration declarations. Keep them checked in so clean installs type-check. Exclude these vendor-generated files from formatting and linting so code generation stays reproducible. Continue applying strict checks to the authored code that uses the declarations.
