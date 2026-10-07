/**
 * Biometria no navegador (WebAuthn/passkeys): digital e Face ID em iOS/Android.
 * Dois modos, escolhidos sozinhos:
 *  - Servidor central no ar: fluxo validado pelo servidor (PC na rede da loja).
 *  - Sem servidor (ex.: site no Netlify): modo LOCAL — o aparelho prova quem
 *    está entrando e o vínculo fica salvo NESTE navegador. Nunca substitui o
 *    cadastro do usuário; só libera o login de quem já existe.
 */
import { startRegistration, startAuthentication } from "@simplewebauthn/browser";
import { apiFetch, serverHealth } from "@/lib/api";

const LOCAL_BIO_KEY = "wc_diarias_webauthn_local_v1";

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

export interface BioRegisterResult {
  ok: boolean;
  message: string;
  mode: "servidor" | "local";
}

/* ------------------------------------------------------------------ */
/* Modo LOCAL (sem servidor): vínculo salvo neste navegador            */
/* ------------------------------------------------------------------ */

interface LocalBioCred { credentialId: string; device: string; createdAt: string; }

function readLocalBio(): Record<string, LocalBioCred> {
  try {
    const raw = localStorage.getItem(LOCAL_BIO_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, LocalBioCred>) : null;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalBio(map: Record<string, LocalBioCred>): void {
  try {
    localStorage.setItem(LOCAL_BIO_KEY, JSON.stringify(map));
  } catch { /* armazenamento cheio/bloqueado */ }
}

/** Biometria local vinculada a este usuário NESTE aparelho (ou null). */
export function biometriaLocalDoUsuario(username: string): { device: string; createdAt: string } | null {
  const cred = readLocalBio()[username.trim().toLowerCase()];
  return cred ? { device: cred.device, createdAt: cred.createdAt } : null;
}

/** Remove o vínculo local deste usuário neste aparelho. */
export function removerBiometriaLocal(username: string): void {
  const map = readLocalBio();
  delete map[username.trim().toLowerCase()];
  writeLocalBio(map);
}

function b64url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function randomChallengeB64url(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let bin = "";
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function registrarBiometriaLocal(username: string): Promise<void> {
  const clean = username.trim().toLowerCase();
  const options = {
    rp: { name: "WC Diárias", id: window.location.hostname },
    user: { id: b64url(`wc-local:${clean}`), name: clean, displayName: clean },
    challenge: randomChallengeB64url(),
    pubKeyCredParams: [
      { type: "public-key", alg: -7 },   // ES256 — Android/iOS/Windows Hello
      { type: "public-key", alg: -257 }, // RS256 — alternativa
    ],
    authenticatorSelection: {
      authenticatorAttachment: "platform",
      residentKey: "preferred",
      // "preferred" e não "required": aparelho sem trava de tela não é recusado.
      userVerification: "preferred",
    },
    timeout: 60000,
    attestation: "none",
  };
  const reg = await startRegistration({ optionsJSON: options as never });
  const credentialId = (reg as { id?: string }).id || "";
  if (!credentialId) throw new Error("O aparelho não devolveu a credencial da biometria.");
  const map = readLocalBio();
  map[clean] = { credentialId, device: deviceName(), createdAt: new Date().toISOString() };
  writeLocalBio(map);
}

/** Pede a digital/Face ID e confirma que é a credencial deste usuário. */
export async function verificarBiometriaLocal(username: string): Promise<void> {
  const clean = username.trim().toLowerCase();
  const local = readLocalBio()[clean];
  if (!local) throw new Error("Nenhuma biometria vinculada neste aparelho para este usuário. Entre com a senha e cadastre em 'Minha biometria'.");
  const options = {
    challenge: randomChallengeB64url(),
    rpId: window.location.hostname,
    allowCredentials: [{ id: local.credentialId, type: "public-key" }],
    userVerification: "preferred",
    timeout: 60000,
  };
  const auth = await startAuthentication({ optionsJSON: options as never });
  if (!auth.id || auth.id !== local.credentialId) throw new Error("A biometria usada não corresponde a este login.");
}

/* ------------------------------------------------------------------ */
/* Tradução dos erros do aparelho para português claro                 */
/* ------------------------------------------------------------------ */

function mensagemCadastro(e: unknown): string {
  const name = (e as { name?: string })?.name || "";
  const detail = e instanceof Error && e.message ? ` Detalhe: ${e.message}` : "";
  if (name === "NotAllowedError") return "A biometria foi cancelada ou não reconhecida. Verifique se há digital/Face cadastrada nas configurações do aparelho e tente de novo.";
  if (name === "InvalidStateError") return "Esta biometria já está cadastrada neste aparelho.";
  if (name === "SecurityError") return "Este endereço não tem permissão para usar a biometria. Abra o sistema pelo endereço oficial, no mesmo navegador.";
  if (name === "NotSupportedError") return "Este navegador não suporta biometria. No celular use Chrome (Android) ou Safari (iPhone).";
  if (name === "AbortError") return "O pedido de biometria expirou. Tente novamente.";
  return `O aparelho recusou o cadastro biométrico.${detail}`;
}

/**
 * Registra a biometria deste aparelho para o usuário LOGADO.
 * Com servidor: valida no servidor. Sem servidor: vínculo local neste navegador.
 */
export async function cadastrarBiometria(username?: string): Promise<BioRegisterResult> {
  if (await serverHealth()) {
    try {
      const options = await apiFetch<WebAuthnOption>("GET", "/api/webauthn/register/options");
      const credential = await startRegistration({ optionsJSON: options as never });
      await apiFetch("POST", "/api/webauthn/register/verify", { credential, device: deviceName() });
      return { ok: true, message: "Biometria vinculada ao seu login neste aparelho.", mode: "servidor" };
    } catch (e) {
      return { ok: false, message: e instanceof Error && e.message ? e.message : mensagemCadastro(e), mode: "servidor" };
    }
  }
  // Sem servidor: modo local (ex.: site publicado no Netlify).
  if (!username) return { ok: false, message: "Entre com seu login antes de cadastrar a biometria.", mode: "local" };
  try {
    await registrarBiometriaLocal(username);
    return { ok: true, message: "Biometria vinculada ao SEU login neste aparelho.", mode: "local" };
  } catch (e) {
    if (e instanceof Error && /já está cadastrada/.test(e.message)) return { ok: false, message: e.message, mode: "local" };
    return { ok: false, message: mensagemCadastro(e), mode: "local" };
  }
}

/**
 * Login por biometria COM servidor: pede o desafio, abre a digital/Face ID
 * do aparelho e valida no servidor. (Sem servidor, o AuthContext usa o modo
 * local — verificarBiometriaLocal.)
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
