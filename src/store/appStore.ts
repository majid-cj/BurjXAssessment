// The app's single store instance, backed by MMKV. Created HERE (not in store/index.ts)
// so the native module stays out of the test/domain import graph — tests build their
// own store with `makeKycStore(createInMemoryStorage())`.

import { mmkvStorage } from '~/storage/mmkvStorage';
import { makeKycStore } from '~/store';

export const useKycStore = makeKycStore(mmkvStorage);
