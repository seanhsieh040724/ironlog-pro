export type SocialProvider = 'line' | 'google' | 'apple';

export const SOCIAL_LABEL: Record<SocialProvider, string> = {
  line: 'LINE',
  google: 'Google',
  apple: 'Apple'
};

const openUrls: Record<SocialProvider, { app: string; web: string }> = {
  line: { app: 'line://', web: 'https://line.me/R/' },
  google: { app: 'google://', web: 'https://accounts.google.com/signin/v2/identifier?flowName=GlifWebSignIn&flowEntry=ServiceLogin' },
  apple: { app: 'https://appleid.apple.com/sign-in', web: 'https://appleid.apple.com/sign-in' }
};

const isMobile = () => /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

/** 跟手機上的其他 App 一樣，把登入交出去：原生殼開啟對應 App，瀏覽器則跳到該 App 或登入頁。 */
export const launchSocialSignIn = (provider: SocialProvider) => {
  const native = window.webkit?.messageHandlers?.authHandler;
  if (native) {
    native.postMessage({ action: 'signIn', provider });
    return;
  }

  const target = openUrls[provider];
  if (isMobile()) {
    window.location.href = provider === 'apple' ? target.web : target.app;
    window.setTimeout(() => {
      if (document.visibilityState === 'visible' && provider !== 'apple') {
        window.location.href = target.web;
      }
    }, 900);
    return;
  }

  window.open(target.web, '_blank', 'noopener,noreferrer');
};
