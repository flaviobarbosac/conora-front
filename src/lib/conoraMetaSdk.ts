import { registerPlugin } from '@capacitor/core'

type MetaEventParams = Record<string, string | number>

export type ConoraMetaSdkPlugin = {
  logEvent(options: { name: string; params?: MetaEventParams; valueToSum?: number }): Promise<{ logged: boolean }>
  getInstallReferrer(): Promise<{ referrer: string }>
}

/** Capacitor rejects a second registerPlugin call with the same name. */
export const ConoraMetaSdk = registerPlugin<ConoraMetaSdkPlugin>('ConoraMetaSdk')
