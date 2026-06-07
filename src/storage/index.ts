// Public storage surface.
//
// NOTE: `mmkvStorage` is intentionally NOT re-exported here. It imports the native
// Nitro module (`react-native-mmkv`), which must stay out of the domain/test import
// graph (jest can't load native modules). The app entry imports it directly from
// `~/storage/mmkvStorage`; everything else depends only on the `KycStorage` interface.
export * from './types';
export * from './inMemoryStorage';
