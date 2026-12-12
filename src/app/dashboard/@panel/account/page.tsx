import { AccountSettingsView } from "../../overlays/account-settings";

// Drawn from the browser's store, which the dashboard filled in, so opening
// it needs no database reads.
export default function AccountPanel() {
  return <AccountSettingsView />;
}
