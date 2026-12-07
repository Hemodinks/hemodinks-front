import { describe, expect, it } from 'vitest';
import { base64UrlToBytes } from './devicePush';

describe('devicePush', () => {
  it('converte a chave pública VAPID de base64url', () => {
    expect(Array.from(base64UrlToBytes('BAEC_-8'))).toEqual([4, 1, 2, 255, 239]);
  });
});
