export type AppleSignInButtonProps = {
  disabled: boolean;
  onBusy: (busy: boolean) => void;
  onError: (message: string) => void;
};

export default function AppleSignInButton(_props: AppleSignInButtonProps) {
  // Native Apple authentication is available on supported iOS devices.
  return null;
}
