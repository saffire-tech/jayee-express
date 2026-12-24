import { describe, expect, it } from 'vitest';
import { canAddBarcodeUnit, createScanGuard, findBarcode, normalizeBarcode } from './barcode';
const products = [{id:'p',barcode:'00123',stock:3,product_variants:[{id:'v',barcode:'00999',stock:2}]}];
describe('barcode POS', () => {
 it('keeps leading zeroes and trims manual entry', () => expect(normalizeBarcode(' 00123 ')).toBe('00123'));
 it('finds the exact variety', () => expect(findBarcode(products,'00999')?.variant?.id).toBe('v'));
 it('finds a base product without guessing its variety', () => expect(findBarcode(products,'00123')).toEqual({product:products[0]}));
 it('does not match unknown or empty codes', () => { expect(findBarcode(products,'bad')).toBeUndefined(); expect(findBarcode(products,' ')).toBeUndefined(); });
 it('ignores the same code for 1.5 seconds but accepts a later repeat', () => { const scan=createScanGuard(); expect(scan('a',0)).toBe(true); expect(scan('a',1499)).toBe(false); expect(scan('a',1500)).toBe(true); });
 it('accepts a different code immediately', () => { const scan=createScanGuard(); scan('a',0); expect(scan('b',20)).toBe(true); });
 it('blocks an exhausted variety', () => expect(canAddBarcodeUnit(10,2,2,2)).toBe(false));
 it('blocks exhausted shared product stock', () => expect(canAddBarcodeUnit(3,5,3,1)).toBe(false));
 it('allows another unit within both stock limits', () => expect(canAddBarcodeUnit(3,2,1,1)).toBe(true));
 it('blocks out of stock without a variety', () => expect(canAddBarcodeUnit(0,undefined,0,0)).toBe(false));
});
