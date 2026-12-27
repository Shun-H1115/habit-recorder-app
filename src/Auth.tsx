import { useState, type FormEvent } from "react";
import {
  signIn,
  confirmSignIn,
  resetPassword,
  confirmResetPassword,
  associateWebAuthnCredential,
} from "aws-amplify/auth";
import { Fingerprint, BookOpen, LockKeyhole } from "lucide-react";
import InstallApp from "./InstallApp";
export default function Auth({ onSignedIn }: { onSignedIn: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [mode, setMode] = useState<
    "passkey" | "password" | "newPassword" | "reset"
  >("passkey");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [enroll, setEnroll] = useState(false);
  const [registered, setRegistered] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "reset") {
        await confirmResetPassword({
          username: email,
          confirmationCode: code,
          newPassword: password,
        });
        setMode("password");
        setPassword("");
        setError("パスワードを更新しました。ログインしてください。");
        return;
      }
      const result =
        mode === "newPassword"
          ? await confirmSignIn({ challengeResponse: password })
          : await signIn({
              username: email.trim(),
              ...(mode === "password"
                ? { password }
                : {
                    options: {
                      authFlowType: "USER_AUTH" as const,
                      preferredChallenge: "WEB_AUTHN" as const,
                    },
                  }),
            });
      if (result.isSignedIn) {
        setPassword("");
        if (mode === "newPassword") setEnroll(true);
        else onSignedIn();
      } else if (
        result.nextStep.signInStep ===
        "CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED"
      ) {
        setMode("newPassword");
        setPassword("");
      } else if (result.nextStep.signInStep === "RESET_PASSWORD") {
        await resetPassword({ username: email });
        setMode("reset");
        setPassword("");
      } else {
        setError(
          "この方法でログインできませんでした。初回は招待メールの仮パスワードをお使いください。",
        );
        setMode("password");
      }
    } catch (cause) {
      if (cause instanceof Error && cause.name === "InvalidPasswordException") {
        setError(
          "英大文字・小文字・数字・記号を含む8文字以上のパスワードを入力してください。",
        );
        return;
      }
      setError(
        "ログインできませんでした。入力内容、パスキー、接続状況を確認してください。",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth-shell">
      <div className="auth-brand">
        <span className="brand-icon">
          <BookOpen size={23} />
        </span>
        iroha<span>学びを、日々の彩りに。</span>
      </div>
      <section className="auth-card">
        <span className="auth-symbol">
          <Fingerprint size={40} />
        </span>
        <p className="eyebrow">YOUR PERSONAL STUDY JOURNAL</p>
        {enroll ? (
          <>
            <h1>{registered ? "パスキーを登録しました" : "パスキーを登録"}</h1>
            <p className="muted">
              {registered
                ? "次回からメールアドレスとパスキーでログインできます。"
                : "この端末の顔認証、指紋、PINなどを使って、次回からパスキーでログインできます。"}
            </p>
            {!registered && (
              <button
                className="primary"
                style={{ marginTop: 24 }}
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setError("");
                  try {
                    await associateWebAuthnCredential();
                    setRegistered(true);
                  } catch {
                    setError(
                      "登録が完了しませんでした。端末の設定を確認して再試行するか、あとで「設定」から登録してください。",
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {busy ? "端末での確認を待っています…" : "パスキーを登録"}
              </button>
            )}
            <p className="error" role="status">
              {error}
            </p>
            <button
              className={registered ? "primary" : "text-button"}
              style={{ marginTop: 16 }}
              disabled={busy}
              onClick={onSignedIn}
            >
              {registered ? "カレンダーを開く" : "あとで登録する"}
            </button>
          </>
        ) : (
          <>
            <h1>
              {mode === "newPassword" ? "パスワードを設定" : "おかえりなさい。"}
            </h1>
            <p className="muted">
              {mode === "newPassword" || mode === "reset"
                ? "英大文字・小文字・数字・記号を含む8文字以上で設定してください。"
                : mode === "password"
                  ? "初回は招待メールに記載された仮パスワードを入力してください。"
                  : "今日の小さな一歩を、ここに。"}
            </p>
            <form onSubmit={submit}>
              <label>
                メールアドレス
                <input
                  type="email"
                  required
                  autoComplete="username webauthn"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={mode === "newPassword" || mode === "reset"}
                />
              </label>
              {mode === "reset" && (
                <label>
                  確認コード
                  <input
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    autoComplete="one-time-code"
                  />
                </label>
              )}
              {mode !== "passkey" && (
                <label>
                  {mode === "newPassword" || mode === "reset"
                    ? "新しいパスワード"
                    : "パスワード"}
                  <input
                    type="password"
                    required
                    minLength={mode === "password" ? 1 : 8}
                    autoComplete={
                      mode === "password" ? "current-password" : "new-password"
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </label>
              )}
              <button className="primary" disabled={busy}>
                {busy
                  ? "確認しています…"
                  : mode === "passkey"
                    ? "パスキーでログイン"
                    : mode === "newPassword" || mode === "reset"
                      ? "パスワードを設定"
                      : "ログイン"}
              </button>
            </form>
            <p role="status" className="error">
              {error}
            </p>
            {(mode === "passkey" || mode === "password") && (
              <>
                <button
                  className="text-button"
                  disabled={busy}
                  onClick={() => {
                    setMode(mode === "passkey" ? "password" : "passkey");
                    setError("");
                  }}
                >
                  {" "}
                  {mode === "passkey"
                    ? "初回ログイン・パスワードを使う"
                    : "パスキーを使う"}
                </button>
                {mode === "password" && (
                  <button
                    className="text-button"
                    disabled={busy || !email}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await resetPassword({ username: email });
                        setMode("reset");
                        setPassword("");
                        setError("メールの確認コードを入力してください。");
                      } catch {
                        setError(
                          "再設定できませんでした。メールアドレスを確認してください。",
                        );
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    パスワードを再設定
                  </button>
                )}
              </>
            )}
          </>
        )}
        {!enroll && mode === "passkey" && <InstallApp />}
        <p className="auth-note">
          <LockKeyhole size={13} /> あなただけの、プライベートな記録。
        </p>
      </section>
    </main>
  );
}
