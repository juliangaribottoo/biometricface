import {
  RekognitionClient,
  DetectFacesCommand,
  CompareFacesCommand,
  CreateFaceLivenessSessionCommand,
  GetFaceLivenessSessionResultsCommand,
  QualityFilter,
  Attribute,
} from "@aws-sdk/client-rekognition";

/**
 * Cliente reutilizable de AWS Rekognition para operaciones de servidor.
 */
const region = process.env.AWS_REGION || "us-east-1";
const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;

export const rekognitionClient = new RekognitionClient({
  region,
  credentials:
    accessKeyId && secretAccessKey
      ? {
          accessKeyId,
          secretAccessKey,
        }
      : undefined,
});

export interface FaceQualityResult {
  approved: boolean;
  reason?: string;
  details?: {
    faceCount: number;
    confidence?: number;
    brightness?: number;
    sharpness?: number;
    pitch?: number;
    roll?: number;
    yaw?: number;
  };
}

/**
 * Convierte un Data URL en formato Base64 a Buffer/Uint8Array de bytes.
 */
function base64ToBytes(base64DataUrl: string): Uint8Array {
  const base64String = base64DataUrl.includes(",")
    ? base64DataUrl.split(",")[1]
    : base64DataUrl;
  const buffer = Buffer.from(base64String, "base64");
  return new Uint8Array(buffer);
}

/**
 * Analiza la calidad y presencia facial en una imagen capturada.
 * - Verifica que exista exactamente 1 rostro.
 * - Revisa niveles de confianza, brillo, nitidez y pose del rostro.
 */
export async function detectFaceQuality(
  base64Image: string
): Promise<FaceQualityResult> {
  try {
    const imageBytes = base64ToBytes(base64Image);

    const command = new DetectFacesCommand({
      Image: { Bytes: imageBytes },
      Attributes: [Attribute.ALL],
    });

    const response = await rekognitionClient.send(command);
    const faces = response.FaceDetails ?? [];

    if (faces.length === 0) {
      return {
        approved: false,
        reason: "No se detectó ningún rostro en la imagen.",
        details: { faceCount: 0 },
      };
    }

    if (faces.length > 1) {
      return {
        approved: false,
        reason: "Se detectaron múltiples rostros. Por favor asegúrate de estar solo.",
        details: { faceCount: faces.length },
      };
    }

    const face = faces[0];
    const confidence = face.Confidence ?? 0;
    const brightness = face.Quality?.Brightness ?? 100;
    const sharpness = face.Quality?.Sharpness ?? 100;
    const pitch = Math.abs(face.Pose?.Pitch ?? 0);
    const roll = Math.abs(face.Pose?.Roll ?? 0);
    const yaw = Math.abs(face.Pose?.Yaw ?? 0);

    // Criterios de aprobación
    if (confidence < 85) {
      return {
        approved: false,
        reason: "Confianza de detección facial muy baja.",
        details: { faceCount: 1, confidence, brightness, sharpness },
      };
    }

    if (brightness < 30) {
      return {
        approved: false,
        reason: "La imagen es demasiado oscura. Mejorá la iluminación.",
        details: { faceCount: 1, confidence, brightness, sharpness },
      };
    }

    if (sharpness < 30) {
      return {
        approved: false,
        reason: "La imagen está muy borrosa. Mantené la cámara firme.",
        details: { faceCount: 1, confidence, brightness, sharpness },
      };
    }

    if (pitch > 35 || roll > 35 || yaw > 35) {
      return {
        approved: false,
        reason: "Mirá directamente a la cámara sin inclinar el rostro.",
        details: { faceCount: 1, confidence, pitch, roll, yaw },
      };
    }

    return {
      approved: true,
      details: {
        faceCount: 1,
        confidence,
        brightness,
        sharpness,
        pitch,
        roll,
        yaw,
      },
    };
  } catch (error: any) {
    console.error("Error al ejecutar Rekognition DetectFaces:", error);
    const isAccessDenied =
      error?.name === "AccessDeniedException" || error?.__type === "AccessDeniedException";
    return {
      approved: false,
      reason: isAccessDenied
        ? "Error de permisos AWS: El usuario IAM 'fintech-mvp-server' no tiene la política 'rekognition:DetectFaces' asignada."
        : "Error interno al validar la imagen biométrica con AWS.",
      details: { faceCount: 0 },
    };
  }
}

export interface CompareFacesResult {
  isMatch: boolean;
  similarity: number;
  reason?: string;
}

/**
 * Compara dos imágenes biométricas (Fuente vs Destino) mediante AWS Rekognition CompareFaces.
 * Verifica que el rostro pertenezca a la misma persona registrada en la cuenta.
 */
export async function compareFaces(
  sourceBase64Image: string,
  targetBase64Image: string,
  similarityThreshold = 80
): Promise<CompareFacesResult> {
  try {
    const sourceBytes = base64ToBytes(sourceBase64Image);
    const targetBytes = base64ToBytes(targetBase64Image);

    const command = new CompareFacesCommand({
      SourceImage: { Bytes: sourceBytes },
      TargetImage: { Bytes: targetBytes },
      SimilarityThreshold: similarityThreshold,
    });

    const response = await rekognitionClient.send(command);
    const matches = response.FaceMatches ?? [];

    if (matches.length === 0) {
      return {
        isMatch: false,
        similarity: 0,
        reason: "El rostro capturado no coincide con la foto de perfil del titular de la cuenta.",
      };
    }

    const topMatch = matches[0];
    const similarity = topMatch.Similarity ?? 0;
    const isMatch = similarity >= similarityThreshold;

    return {
      isMatch,
      similarity,
      reason: isMatch
        ? undefined
        : "El porcentaje de similitud facial es insuficiente para validar la titularidad.",
    };
  } catch (error: any) {
    console.error("Error al ejecutar Rekognition CompareFaces:", error);
    return {
      isMatch: false,
      similarity: 0,
      reason: "No se pudo realizar la comparación facial de identidad con AWS Rekognition.",
    };
  }
}

/**
 * Crea una sesión de AWS Rekognition Face Liveness para ser usada por el componente del cliente.
 */
export async function createLivenessSession(): Promise<string> {
  const command = new CreateFaceLivenessSessionCommand({
    Settings: {
      AuditImagesLimit: 1,
    },
  });

  const response = await rekognitionClient.send(command);
  if (!response.SessionId) {
    throw new Error("No se pudo obtener el SessionId de AWS Rekognition Face Liveness.");
  }
  return response.SessionId;
}

export interface LivenessResult {
  isLive: boolean;
  confidence: number;
  status: string;
  auditImageBase64?: string;
}

/**
 * Consulta los resultados de una sesión activa de AWS Rekognition Face Liveness.
 */
export async function getLivenessSessionResults(
  sessionId: string
): Promise<LivenessResult> {
  const command = new GetFaceLivenessSessionResultsCommand({
    SessionId: sessionId,
  });

  const response = await rekognitionClient.send(command);
  const confidence = response.Confidence ?? 0;
  const isLive = response.Status === "SUCCEEDED" && confidence >= 80;

  let auditImageBase64: string | undefined;
  if (response.AuditImages && response.AuditImages.length > 0 && response.AuditImages[0].Bytes) {
    const bytes = response.AuditImages[0].Bytes;
    auditImageBase64 = `data:image/jpeg;base64,${Buffer.from(bytes).toString("base64")}`;
  }

  return {
    isLive,
    confidence,
    status: response.Status ?? "UNKNOWN",
    auditImageBase64,
  };
}
