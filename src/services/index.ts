// Service surface. The fake backend implements the same signatures a real KYC
// adapter would, so swapping it is a one-line change at the app entry.
export * from './fakeKycService';
export * from './documentOcr';
