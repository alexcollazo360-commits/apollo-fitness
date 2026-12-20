export async function appleDeletionAvailable(): Promise<boolean> { return false; }
export async function getAppleDeletionCode(_subject?: string): Promise<string> { throw new Error('Apple authorization is unavailable on this device.'); }
