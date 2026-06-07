# Phase 0 — Scaffold (≈10 min)

Goal: project boots, all deps installed, `~/` alias works, `npm test` runs an empty suite green.

## Steps

1. **Create + install** (see `00-overview.md` dependency block). Use `npx create-expo-app@latest`.

2. **tsconfig.json** — strict + path alias:
   ```jsonc
   {
     "extends": "expo/tsconfig.base",
     "compilerOptions": {
       "strict": true,
       "noUncheckedIndexedAccess": true,
       "baseUrl": ".",
       "paths": { "~/*": ["src/*"] }
     }
   }
   ```

3. **babel.config.js** — module-resolver so `~/` resolves at runtime:
   ```js
   module.exports = function (api) {
     api.cache(true);
     return {
       presets: ['babel-preset-expo'],
       plugins: [
         ['module-resolver', { alias: { '~': './src' } }],
       ],
     };
   };
   ```

4. **jest** — `package.json`:
   ```jsonc
   {
     "scripts": { "test": "jest", "test:watch": "jest --watch" },
     "jest": {
       "preset": "jest-expo",
       "transformIgnorePatterns": [
         "node_modules/(?!((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|@react-navigation/.*|react-native-mmkv|react-native-nitro-modules))"
       ],
       "moduleNameMapper": { "^~/(.*)$": "<rootDir>/src/$1" }
     }
   }
   ```
   > Tests never import `react-native-mmkv` directly (storage is injected), so we don't need to mock
   > the native module. The transformIgnore entry is defensive only.

5. **Smoke test** — `__tests__/smoke.test.ts` with `expect(1+1).toBe(2)`; run `npm test`; delete after.

6. **MMKV / dev build note**: MMKV v4 needs `expo prebuild` + a dev build (no Expo Go). Do prebuild
   now so it's not a surprise at demo time, but you can develop domain/tests without it.

## Exit criteria
- [ ] `npm test` green on the smoke test.
- [ ] `import x from '~/domain/kyc'` type-resolves (create empty barrels if needed).
- [ ] App launches on a dev build (or at least prebuild completes without error).
