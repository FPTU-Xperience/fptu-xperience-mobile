export const supportsPushNotifications = false;
export async function isPushEnabled(_userId: string): Promise<boolean> { return false; }
export async function setPushEnabled(_userId: string, _enabled: boolean): Promise<void> {}
export async function revokePushRegistration(_accessToken: string): Promise<void> {}
export function listenToPush(_userId: string, _onOpen: (id: number) => void): () => void { return () => {}; }
