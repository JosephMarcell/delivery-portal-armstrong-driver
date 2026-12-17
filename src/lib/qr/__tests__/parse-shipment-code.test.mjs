import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseShipmentQrInput } from '../parse-shipment-code.ts';

describe('parseShipmentQrInput', () => {
  it('parses direct shipping URL paths (/trip/<code> and /t/<code>)', () => {
    assert.deepEqual(
      parseShipmentQrInput('https://driver.armstrong.co.id/trip/SI-NKB-260802001'),
      { code: 'SI-NKB-260802001', sourceFormat: 'url' },
    );

    assert.deepEqual(
      parseShipmentQrInput('http://localhost:3001/t/si-nkb-260802002/'),
      { code: 'SI-NKB-260802002', sourceFormat: 'url' },
    );

    assert.deepEqual(
      parseShipmentQrInput('/trip/SI-NKB-260802003?from=qr'),
      { code: 'SI-NKB-260802003', sourceFormat: 'url' },
    );
  });

  it('parses URL query parameter formats (?code=, ?shipmentNo=)', () => {
    assert.deepEqual(
      parseShipmentQrInput('https://driver.armstrong.local/?code=si-nkb-260802001'),
      { code: 'SI-NKB-260802001', sourceFormat: 'url' },
    );

    assert.deepEqual(
      parseShipmentQrInput('https://portal.armstrong.local/scan?shipmentNo=SI-NKB-260802009'),
      { code: 'SI-NKB-260802009', sourceFormat: 'url' },
    );
  });

  it('parses JSON QR payloads', () => {
    assert.deepEqual(
      parseShipmentQrInput('{"shipmentNo":"si-nkb-260802001","plant":"NKB J3"}'),
      { code: 'SI-NKB-260802001', sourceFormat: 'json' },
    );

    assert.deepEqual(
      parseShipmentQrInput('{"code":"SI_TEST_001"}'),
      { code: 'SI_TEST_001', sourceFormat: 'json' },
    );
  });

  it('parses plain shipment codes and normalizes case/whitespace', () => {
    assert.deepEqual(parseShipmentQrInput('  si-nkb-260802001  '), {
      code: 'SI-NKB-260802001',
      sourceFormat: 'code',
    });
  });

  it('rejects empty, malformed, and unsafe inputs', () => {
    assert.equal(parseShipmentQrInput(''), null);
    assert.equal(parseShipmentQrInput('   '), null);
    assert.equal(parseShipmentQrInput('AB'), null);
    assert.equal(parseShipmentQrInput('javascript:alert(1)'), null);
    assert.equal(parseShipmentQrInput('https://evil.example.com/login'), null);
    assert.equal(parseShipmentQrInput('<script>SI-1234</script>'), null);
    assert.equal(parseShipmentQrInput('{invalid json'), null);
  });
});
