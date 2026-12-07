// Skips husky in production installs (Docker) and CI, where git hooks make no sense.
if (process.env.NODE_ENV === 'production' || process.env.CI === 'true') {
  process.exit(0);
}
const { default: husky } = await import('husky');
console.log(husky());
