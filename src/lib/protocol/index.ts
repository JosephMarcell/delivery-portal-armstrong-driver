import type { DriverProtocolAdapter } from './adapter';
import { BridgeProtocolAdapter } from './bridge-adapter';
import { MockDriverProtocolAdapter } from './mock-adapter';

export {
  ProtocolError,
  type DriverProtocolAdapter,
  type ProtocolErrorCode,
  type SampleShipmentSummary,
} from './adapter';

let cachedAdapter: DriverProtocolAdapter | null = null;

export function getDriverProtocolAdapter(): DriverProtocolAdapter {
  if (cachedAdapter) return cachedAdapter;

  const mode = (process.env['NEXT_PUBLIC_DRIVER_PROTOCOL_ADAPTER'] ?? 'mock')
    .trim()
    .toLowerCase();

  cachedAdapter =
    mode === 'bridge'
      ? new BridgeProtocolAdapter()
      : new MockDriverProtocolAdapter();

  return cachedAdapter;
}
