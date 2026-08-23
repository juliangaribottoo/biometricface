"use client";

import { Amplify } from "aws-amplify";

let isAmplifyConfigured = false;

/**
 * Inicializa la configuración de AWS Amplify en el cliente utilizando el Identity Pool ID de Cognito.
 * Esto permite al componente FaceLivenessDetector obtener credenciales temporales sin usuario autenticado.
 */
export function initAmplifyClient() {
  if (isAmplifyConfigured) return;

  const identityPoolId = process.env.NEXT_PUBLIC_AWS_COGNITO_IDENTITY_POOL_ID;
  const region = process.env.NEXT_PUBLIC_AWS_REGION || process.env.AWS_REGION || "us-east-1";

  if (identityPoolId) {
    Amplify.configure({
      Auth: {
        Cognito: {
          identityPoolId,
          allowGuestAccess: true,
        },
      },
    });
    isAmplifyConfigured = true;
  }
}
