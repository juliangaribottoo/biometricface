import * as React from "react";
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useBiometricLoanVerification } from "@/hooks/useBiometricLoanVerification";

const track = { stop: vi.fn() } as unknown as MediaStreamTrack;
const stream = { getTracks: () => [track] } as unknown as MediaStream;

function mockCamera() {
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: vi.fn().mockResolvedValue(stream) } });
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
  Object.defineProperty(HTMLMediaElement.prototype, "readyState", { configurable: true, get: () => HTMLMediaElement.HAVE_CURRENT_DATA });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/jpeg;base64,AA==");
}

describe("useBiometricLoanVerification", () => {
  beforeEach(() => { vi.restoreAllMocks(); track.stop = vi.fn(); mockCamera(); });
  it("aprueba en segundo plano sin activar el modal", async () => {
    const onApproved = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() => useBiometricLoanVerification({ verifyCapture: vi.fn().mockResolvedValue({ approved: true }), onApproved }));
    await act(async () => { await result.current.startPassiveVerification(); });
    expect(result.current.status).toBe("APPROVED"); expect(onApproved).toHaveBeenCalledOnce(); expect(track.stop).toHaveBeenCalled();
  });
  it("abre el reintento activo tras rechazo pasivo y luego aprueba", async () => {
    const verifyCapture = vi.fn().mockResolvedValueOnce({ approved: false }).mockResolvedValueOnce({ approved: true });
    const { result } = renderHook(() => useBiometricLoanVerification({ verifyCapture, onApproved: vi.fn().mockResolvedValue(undefined) }));
    await act(async () => { await result.current.startPassiveVerification(); });
    expect(result.current.status).toBe("ACTIVE_RETRY_MODAL");
    await act(async () => { await result.current.startActiveCamera(); await result.current.submitActiveRetry(); });
    expect(result.current.status).toBe("APPROVED");
  });
  it("bloquea e inicializa el caso n8n tras un segundo rechazo", async () => {
    const { result } = renderHook(() => useBiometricLoanVerification({ verifyCapture: vi.fn().mockResolvedValue({ approved: false }), onApproved: vi.fn().mockResolvedValue(undefined) }));
    await act(async () => { await result.current.startPassiveVerification(); });
    await act(async () => { await result.current.startActiveCamera(); });
    await act(async () => { await result.current.submitActiveRetry(); });
    expect(result.current.status).toBe("LOCKED_MANUAL_VALIDATION"); expect(result.current.exportN8nPayload()?.messages).toHaveLength(1);
  });
  it("detiene todas las pistas después de la captura pasiva", async () => {
    const { result } = renderHook(() => useBiometricLoanVerification({ verifyCapture: vi.fn().mockResolvedValue({ approved: true }), onApproved: vi.fn().mockResolvedValue(undefined) }));
    await act(async () => { await result.current.startPassiveVerification(); });
    expect(track.stop).toHaveBeenCalled();
  });
  it("bloquea permanentemente si la verificación en 1 llamado de n8n falla", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      ok: true,
      json: async () => ({ approved: false, reason: "No coincide la persona." }),
    } as Response);
    const { result } = renderHook(() => useBiometricLoanVerification({ verifyCapture: vi.fn().mockResolvedValue({ approved: false }), onApproved: vi.fn().mockResolvedValue(undefined) }));
    await act(async () => { await result.current.startPassiveVerification(); });
    await act(async () => { await result.current.startActiveCamera(); });
    await act(async () => { await result.current.submitActiveRetry(); });
    expect(result.current.status).toBe("LOCKED_MANUAL_VALIDATION");

    await act(async () => {
      await result.current.submitSingleShotReview("data:image/jpeg;base64,AA==", "data:image/jpeg;base64,BB==");
    });

    expect(result.current.status).toBe("PERMANENT_LOCK_MAIL_REQUIRED");
    expect(result.current.lockReason).toContain("No coincide la persona");
  });
  it("recibe y transfiere la foto de referencia del usuario para la comparación facial", async () => {
    const verifyCapture = vi.fn().mockResolvedValue({ approved: true });
    const referencePhoto = "data:image/jpeg;base64,REF_PHOTO";
    const { result } = renderHook(() =>
      useBiometricLoanVerification({
        referencePhoto,
        userEmail: "test@ejemplo.com",
        verifyCapture,
        onApproved: vi.fn().mockResolvedValue(undefined),
      })
    );
    await act(async () => { await result.current.startPassiveVerification(); });
    expect(verifyCapture).toHaveBeenCalledWith(
      expect.objectContaining({
        attempt: "passive",
        imageDataUrl: expect.stringMatching(/^data:image\/jpeg;base64,/),
      })
    );
  });
});
