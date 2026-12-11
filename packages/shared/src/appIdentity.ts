/** What keeps this fork apart from an installed T3 Code: none of these may match upstream's. */

export const APP_NAME = "Tweaks V2";
export const APP_BUNDLE_ID = "com.t3tools.t3code.tweaks-v2";
/** Under the user's home directory. */
export const APP_HOME_DIRECTORY = ".t3-tweaks-v2";
/** Electron's own profile, under the OS app data directory, and the packaged app's internal name. */
export const APP_PROFILE_DIRECTORY = "t3code-tweaks-v2";

const APP_SCHEME = "tweaks-v2";
const DEVELOPMENT_APP_SCHEME = "tweaks-v2-dev";

/** The URL scheme the desktop app registers and serves its window from, without the colon. */
export const appScheme = (isDevelopment: boolean): string =>
  isDevelopment ? DEVELOPMENT_APP_SCHEME : APP_SCHEME;

/** Whether a `URL.protocol`, which includes the colon, belongs to this app. */
export const isAppProtocol = (protocol: string): boolean =>
  protocol === `${APP_SCHEME}:` || protocol === `${DEVELOPMENT_APP_SCHEME}:`;

const T3_CODE_PROTOCOL = /^t3code(?:-[a-z]+)?:$/;

/**
 * Whether to read a pairing or prompt link with this `URL.protocol`: this app's own, or any T3 Code
 * channel's. For reading a link's contents only; use {@link isAppProtocol} to decide trust.
 */
export const isReadableLinkProtocol = (protocol: string): boolean =>
  isAppProtocol(protocol) || T3_CODE_PROTOCOL.test(protocol);
