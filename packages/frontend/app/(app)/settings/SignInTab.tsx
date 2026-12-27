"use client";
import { timeAgo } from "@mokara/shared/format";
import type { SocialProvider } from "@mokara/shared/options";
import { DAYS } from "@mokara/shared/limits";
import { useState } from "react";
import { AnimatePresence } from "framer-motion";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { LineIcon } from "@/components/LineIcon";
import { ReadFailed } from "@/components/ReadFailed";
import { ProviderMark } from "@/components/SocialSignIn";
import { ErrorBanner } from "@/components/ErrorBanner";
import { useAction } from "@/hooks/use-action";
import { useLive } from "@/hooks/use-live";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { PasswordDialog } from "./PasswordDialog";
import { Section } from "./Section";
import type { useSettingsDevices } from "./use-settings-devices";

const PROVIDERS = [
  { id: "google", name: "Google", note: null },
  {
    id: "github",
    name: "GitHub",
    note: "Only for signing in. Issues are under the GitHub tab.",
  },
] as const;

async function readMethods(signal: AbortSignal) {
  const [available, linked] = await Promise.all([
    api.socialProviders(signal),
    api.socialConnections(signal),
  ]);
  return { providers: available.providers, connections: linked.connections };
}

export function SignInTab({ devices }: { devices: ReturnType<typeof useSettingsDevices> }) {
  const [dialog, setDialog] = useState<"password" | "everywhere" | null>(null);
  const [changed, setChanged] = useState(false);
  const close = () => setDialog(null);
  return (
    <>
      <Section
        title="Ways to sign in"
        help="Add a second one, so you can still get in if you lose the first."
      >
        <Methods changed={changed} onPassword={() => setDialog("password")} />
      </Section>
      <Section
        title="Where you’re signed in"
        help={`Each device signs out by itself after ${DAYS.session} days.`}
      >
        {devices.devicesError ? (
          <ReadFailed
            message={devices.devicesError.message}
            onRetry={() => void devices.loadDevices()}
          />
        ) : !devices.devices ? (
          <p className="settings-note work-wait" role="status">
            Loading devices…
          </p>
        ) : (
          <ul className="work-rows">
            {devices.devices.map((device) => (
              <li key={device.id}>
                <div className="work-row">
                  <span className="work-row-name">
                    <b>{device.device}</b>
                    <small>
                      {device.current ? (
                        <span className="settings-here">This device</span>
                      ) : (
                        `Last used ${timeAgo(device.last_seen_at)}`
                      )}
                    </small>
                  </span>
                  {!device.current && (
                    <button
                      type="button"
                      className="app-button is-quiet"
                      aria-label={`Log out ${device.device}`}
                      disabled={devices.devicesBusy}
                      onClick={() => void devices.onRevokeDevice(device.id)}
                    >
                      Log out
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="settings-all" onClick={() => setDialog("everywhere")}>
          Log out everywhere
        </button>
      </Section>
      <AnimatePresence>
        {dialog === "password" && (
          <PasswordDialog
            key="password"
            onSaved={() => {
              close();
              setChanged(true);
              void devices.loadDevices();
            }}
            onClose={close}
          />
        )}
        {dialog === "everywhere" && (
          <ConfirmDialog
            key="everywhere"
            title="Log out everywhere?"
            help="This includes the device you’re using now, so you’ll have to sign in again."
            action="Log out everywhere"
            danger
            failed="Couldn’t log out your devices. Try again."
            onConfirm={() => api.revokeAllSessions()}
            // The answer already cleared this device's cookie.
            onDone={() => window.location.assign("/")}
            onClose={close}
          />
        )}
      </AnimatePresence>
    </>
  );
}

function Methods({ changed, onPassword }: { changed: boolean; onPassword: () => void }) {
  const session = useSession();
  const user = session.status === "authed" ? session.user : null;
  const methods = useLive(readMethods);
  const { act, busy, error } = useAction();
  const [opening, setOpening] = useState<string | null>(null);

  async function connect(provider: SocialProvider) {
    setOpening(provider);
    const result = await act(() => api.startSocial(provider, { intent: "link" }), {
      fallback: "Couldn’t open the sign-in page. Try again.",
    });
    if (result) window.location.assign(result.url);
    else setOpening(null);
  }

  return (
    <>
      <ul className="work-rows settings-methods">
        <li>
          <div className="work-row">
            <LineIcon name="person" size={22} />
            <span className="work-row-name">
              <b>Username and password</b>
              <small role="status">
                {!user?.password_login_enabled
                  ? "Not set up. You sign in with Google or GitHub."
                  : changed
                    ? "Password changed. Your other devices were logged out."
                    : `@${user.username}`}
              </small>
            </span>
            {user?.password_login_enabled && (
              <button type="button" className="app-button is-quiet" onClick={onPassword}>
                Change password
              </button>
            )}
          </div>
        </li>
        {methods.data &&
          PROVIDERS.map(({ id, name, note }) => {
            const linked = methods.data?.connections.find((row) => row.provider === id);
            const offered = methods.data?.providers.some(
              (row) => row.provider === id && row.enabled
            );
            const line = linked?.email ?? (offered || linked ? note : "Not available here.");
            return (
              <li key={id}>
                <div className="work-row">
                  <ProviderMark provider={id} />
                  <span className="work-row-name">
                    <b>{name}</b>
                    {line && <small>{line}</small>}
                  </span>
                  {linked ? (
                    <span className="settings-ok">
                      <LineIcon name="tick" weight={2.4} />
                      Connected
                    </span>
                  ) : (
                    offered && (
                      <button
                        type="button"
                        className="app-button is-quiet"
                        aria-label={`Connect ${name}`}
                        disabled={busy || opening !== null}
                        onClick={() => void connect(id)}
                      >
                        {opening === id ? "Opening…" : "Connect"}
                      </button>
                    )
                  )}
                </div>
              </li>
            );
          })}
      </ul>
      {!methods.data && methods.error && (
        <ReadFailed message={methods.error.message} onRetry={methods.refresh} />
      )}
      <ErrorBanner className="mt-4" message={error?.message} />
    </>
  );
}
