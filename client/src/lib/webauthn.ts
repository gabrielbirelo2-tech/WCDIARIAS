/**
 * Biometria no navegador (WebAuthn/passkeys): digital e Face ID em iOS/Android.
 * Fluxo sempre validado pelo servidor central — a biometria do aparelho só
 * LIBERA o login do usuário já cadastrado; nunca substitui o cadastro.
 */
import { startRegistration, startAuthentication } from "@simplewebauthn/browser";
import { apiFetch, serverHealth } from "@/lib/api";

/** Nome curto do aparelho para identificar a biometria cadastrada. */
export function deviceName(): string {
  try {
    const ua = navigator.userAgent;
    const isIOS = /iPhone|iPad|iPod/.test(ua);
    const isAndroid = /Android/.test(ua);
    const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Navegador";
    if (isIOS) return `iPhone/iPad · ${browser}`;
    if (isAndroid) return `Android · ${browser}`;
    return `Computador · ${browser}`;
  } catch {
    return "Aparelho";
  }
}

/** O aparelho suporta biometria/plataforma? (Android, iOS, Windows Hello etc.) */
export async function biometriaSuportada(): Promise<boolean> {
  try {
    if (!window.isSecureContext) return false;
    if (!window.PublicKeyCredential) return false;
    // A detecção vive no método ESTÁTICO da interface PublicKeyCredential.
    const det = (window.PublicKeyCredential as unknown as {
      isUserVerifyingPlatformAuthenticatorAvailable?: () => Promise<boolean>;
    }).isUserVerifyingPlatformAuthenticatorAvailable;
    if (typeof det === "function") return await det.call(window.PublicKeyCredential);
    return false;
  } catch {
    return false;
  }
}

export interface WebAuthnOption {
  challenge: string;
  [k: string]: unknown;
}

/** Registra a biometria deste aparelho para o usuário LOGADO. */
export async function cadastrarBiometria(): Promise<{ ok: boolean; message: string }> {
  if (!(await serverHealth())) return { ok: false, message: "Sem conexão com o servidor central — a biometria precisa do servidor." };
  const options = await apiFetch<WebAuthnOption>("GET", "/api/webauthn/register/options");
  let credential: unknown;
  try {
    credential = await startRegistration({ optionsJSON: options as never });
  } catch (e) {
    const name = (e as { name?: string })?.name || "";
    if (name === "NotAllowedError") return { ok: false, message: "Biometria cancelada no aparelho." };
    if (name === "InvalidStateError") return { ok: false, message: "Esta biometria já está cadastrada neste aparelho." };
    return { ok: false, message: "O aparelho recusou o cadastro biométrico." };
  }
  await apiFetch("POST", "/api/webauthn/register/verify", { credential, device: deviceName() });
  return { ok: true, message: "Biometria vinculada ao seu login neste aparelho." };
}

/**
 * Login por biometria: pede o desafio do servidor, abre a digital/Face ID
 * do aparelho e valida no servidor. Retorna o mesmo payload do login normal.
 */
export async function loginComBiometria(username: string): Promise<{ token: string; user: unknown }> {
  const options = await apiFetch<WebAuthnOption>("POST", "/api/webauthn/login/options", { username: username.trim().toLowerCase() });
  let credential: unknown;
  try {
    credential = await startAuthentication({ optionsJSON: options as never });
  } catch (e) {
    const name = (e as { name?: string })?.name || "";
    if (name === "NotAllowedError") throw new Error("Biometria cancelada no aparelho.");
    if (name === "SecurityError") throw new Error("Esta biometria pertence a outro site/aparelho.");
    throw new Error("O aparelho não conseguiu validar a biometria.");
  }
  return await apiFetch<{ token: string; user: unknown }>("POST", "/api/webauthn/login/verify", { username: username.trim().toLowerCase(), credential });
}
