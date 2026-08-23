/**
 * Utilidades de hashing para la simulación de autenticación.
 *
 * IMPORTANTE (nota de seguridad para producción):
 * Este MVP corre 100% en el cliente (sin backend real), por lo que usamos
 * la Web Crypto API (SHA-256 + salt aleatorio) únicamente para evitar
 * persistir contraseñas en texto plano en localStorage durante la demo.
 * En un entorno de producción real, el hashing de contraseñas SIEMPRE debe
 * ocurrir en el servidor con un algoritmo diseñado para credenciales
 * (bcrypt, scrypt o Argon2id), nunca en el cliente ni con SHA-256 puro.
 */

function bufferToHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function generateSalt(): string {
  const array = new Uint8Array(16);
  crypto.getRandomValues(array);
  return bufferToHex(array.buffer);
}

async function sha256(message: string): Promise<string> {
  const data = new TextEncoder().encode(message);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return bufferToHex(hashBuffer);
}

/** Devuelve un hash con el formato "salt:hash" listo para persistir. */
export async function hashPassword(plainPassword: string): Promise<string> {
  const salt = generateSalt();
  const hash = await sha256(`${salt}:${plainPassword}`);
  return `${salt}:${hash}`;
}

/** Compara una contraseña en texto plano contra un hash "salt:hash". */
export async function verifyPassword(
  plainPassword: string,
  storedHash: string
): Promise<boolean> {
  const [salt, hash] = storedHash.split(":");
  if (!salt || !hash) return false;
  const candidate = await sha256(`${salt}:${plainPassword}`);
  return candidate === hash;
}

/**
 * Genera una huella (hash SHA-256) no reversible a partir de un dato
 * sensible arbitrario (ej. una imagen biométrica en Base64).
 *
 * Se usa para dejar registro de auditoría de que la verificación facial
 * ocurrió, SIN persistir el dato biométrico original: dado que el hash
 * no puede revertirse a la imagen fuente, cumple el principio de
 * "no almacenar biometría sin cifrar" evitando directamente conservarla.
 * En un backend real, la imagen cruda solo debe viajar una vez por HTTPS
 * hacia un proveedor de verificación de identidad (KYC) y no persistirse
 * en el cliente ni en bases de datos sin cifrado a nivel de campo.
 */
export async function hashBiometricReference(base64Image: string): Promise<string> {
  const fullHash = await sha256(base64Image);
  return fullHash.slice(0, 24);
}
