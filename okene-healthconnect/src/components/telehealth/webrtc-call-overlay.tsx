"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  CameraOff,
  Loader2,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  RefreshCw,
  Video,
} from "lucide-react";
import type { TelehealthCallItem } from "@/lib/telehealth/types";

type WebRtcCallOverlayProps = {
  visitId: string;
  currentUserId: string;
  peerName: string;
  outgoingRequest: { callType: "audio" | "video"; nonce: number } | null;
  incomingCall: TelehealthCallItem | null;
  onClose: () => void;
};

function getIceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ];
  const turnUrl = process.env.NEXT_PUBLIC_TURN_URL;
  if (turnUrl) {
    servers.push({
      urls: turnUrl,
      username: process.env.NEXT_PUBLIC_TURN_USER || undefined,
      credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL || undefined,
    });
  }
  return servers;
}

function formatCallDuration(secs: number): string {
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return `${mins.toString().padStart(2, "0")}:${rem.toString().padStart(2, "0")}`;
}

export function WebRtcCallOverlay({
  visitId,
  currentUserId,
  peerName,
  outgoingRequest,
  incomingCall,
  onClose,
}: WebRtcCallOverlayProps) {
  const [call, setCall] = useState<TelehealthCallItem | null>(incomingCall);
  const [phase, setPhase] = useState<"idle" | "ringing_out" | "ringing_in" | "connecting" | "connected" | "ended" | "error">(
    incomingCall ? "ringing_in" : outgoingRequest ? "ringing_out" : "idle",
  );
  const [errorMsg, setErrorMsg] = useState("");
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [cameraNotice, setCameraNotice] = useState("");
  const [durationSecs, setDurationSecs] = useState(0);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const appliedIceCountRef = useRef(0);
  const callIdRef = useRef<string | null>(incomingCall?.id ?? null);
  const answerAppliedRef = useRef(false);

  const cleanupMediaAndPc = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
  }, []);

  const sendSignal = useCallback(
    async (callId: string, payload: Record<string, unknown>) => {
      try {
        const res = await fetch(`/api/telehealth/${visitId}/calls/${callId}/signal`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          return (await res.json()) as TelehealthCallItem;
        }
      } catch {
        // Ignore transient network errors
      }
      return null;
    },
    [visitId],
  );

  const setupPeerConnection = useCallback(
    async (callType: "audio" | "video", callIdForIce: () => string | null) => {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video:
          callType === "video"
            ? {
                facingMode,
                width: { ideal: 640, max: 1280 },
                height: { ideal: 480, max: 720 },
                frameRate: { ideal: 24, max: 30 },
              }
            : false,
      });
      localStreamRef.current = stream;
      if (localVideoRef.current && callType === "video") {
        localVideoRef.current.srcObject = stream;
      }

      const pc = new RTCPeerConnection({ iceServers: getIceServers() });
      pcRef.current = pc;

      for (const track of stream.getTracks()) {
        const sender = pc.addTrack(track, stream);
        if (track.kind === "video") {
          try {
            const params = sender.getParameters();
            if (!params.encodings || params.encodings.length === 0) {
              params.encodings = [{}];
            }
            params.encodings[0].maxBitrate = 900_000;
            params.encodings[0].maxFramerate = 24;
            params.degradationPreference = "maintain-resolution";
            void sender.setParameters(params).catch(() => {});
          } catch {
            // Some browsers restrict setParameters before negotiation
          }
        }
      }

      pc.ontrack = (evt) => {
        const [remoteStream] = evt.streams;
        if (!remoteStream) return;
        if (callType === "video" && remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = remoteStream;
        }
        if (remoteAudioRef.current) {
          remoteAudioRef.current.srcObject = remoteStream;
        }
      };

      pc.onicecandidate = (evt) => {
        const cid = callIdForIce();
        if (evt.candidate && cid) {
          void sendSignal(cid, { action: "ice", candidate: evt.candidate.toJSON() });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "connected") {
          setPhase("connected");
        } else if (pc.connectionState === "failed" || pc.connectionState === "disconnected") {
          setErrorMsg("Call connection was lost. Please check your internet connection.");
          setPhase("error");
        }
      };

      return pc;
    },
    [facingMode, sendSignal],
  );

  // Start outgoing call when outgoingRequest changes
  useEffect(() => {
    if (!outgoingRequest) return;
    const req = outgoingRequest;
    let cancelled = false;

    async function startOutgoing() {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === "undefined") {
        setErrorMsg("Voice/video calling is not supported on this browser.");
        setPhase("error");
        return;
      }

      appliedIceCountRef.current = 0;
      answerAppliedRef.current = false;

      try {
        const pc = await setupPeerConnection(req.callType, () => callIdRef.current);
        if (cancelled) return;
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        const res = await fetch(`/api/telehealth/${visitId}/calls`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            call_type: req.callType,
            offer_sdp: JSON.stringify(offer),
          }),
        });
        if (!res.ok) {
          const err = (await res.json().catch(() => null)) as { detail?: string } | null;
          throw new Error(err?.detail || "Could not start call.");
        }
        const created = (await res.json()) as TelehealthCallItem;
        if (cancelled) return;
        callIdRef.current = created.id;
        setCall(created);
      } catch (err) {
        cleanupMediaAndPc();
        setErrorMsg(err instanceof Error ? err.message : "Microphone/camera permission denied or unavailable.");
        setPhase("error");
      }
    }

    void startOutgoing();
    return () => {
      cancelled = true;
      cleanupMediaAndPc();
    };
  }, [outgoingRequest, visitId, setupPeerConnection, cleanupMediaAndPc]);

  // Poll signaling state while ringing or connecting
  useEffect(() => {
    const cid = call?.id;
    if (!cid || !["ringing_out", "connecting", "connected"].includes(phase)) return;

    const timer = window.setInterval(async () => {
      try {
        const res = await fetch(`/api/telehealth/${visitId}/calls/${cid}`);
        if (!res.ok) return;
        const latest = (await res.json()) as TelehealthCallItem;
        setCall(latest);

        if (["ended", "rejected", "missed", "failed"].includes(latest.status)) {
          cleanupMediaAndPc();
          setPhase("ended");
          setErrorMsg(
            latest.status === "rejected"
              ? "Call was declined."
              : latest.status === "missed"
                ? "No answer."
                : "Call ended.",
          );
          return;
        }

        const pc = pcRef.current;
        if (!pc) return;

        // Caller applies answer SDP once
        if (latest.caller_id === currentUserId && latest.answer_sdp && !answerAppliedRef.current) {
          answerAppliedRef.current = true;
          const answerDesc = JSON.parse(latest.answer_sdp) as RTCSessionDescriptionInit;
          await pc.setRemoteDescription(new RTCSessionDescription(answerDesc));
          setPhase("connecting");
        }

        // Apply new remote ICE candidates
        const remoteCands =
          latest.caller_id === currentUserId ? latest.callee_ice_candidates : latest.caller_ice_candidates;
        if (Array.isArray(remoteCands) && remoteCands.length > appliedIceCountRef.current) {
          const newOnes = remoteCands.slice(appliedIceCountRef.current);
          appliedIceCountRef.current = remoteCands.length;
          for (const cand of newOnes) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(cand));
            } catch {
              // Ignore invalid candidate
            }
          }
        }
      } catch {
        // Ignore transient poll errors
      }
    }, 1200);

    return () => window.clearInterval(timer);
  }, [call?.id, phase, visitId, currentUserId, cleanupMediaAndPc]);

  // Call duration timer when genuinely connected
  useEffect(() => {
    if (phase !== "connected") return;
    const t = window.setInterval(() => setDurationSecs((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [phase]);

  // Unanswered outgoing timeout (45s)
  useEffect(() => {
    if (phase !== "ringing_out" || !call?.id) return;
    const t = window.setTimeout(async () => {
      await sendSignal(call.id, { action: "missed" });
      cleanupMediaAndPc();
      setErrorMsg("No answer from recipient.");
      setPhase("ended");
    }, 45000);
    return () => window.clearTimeout(t);
  }, [phase, call?.id, sendSignal, cleanupMediaAndPc]);

  async function handleAcceptIncoming() {
    if (!call) return;
    setPhase("connecting");
    appliedIceCountRef.current = 0;

    try {
      const pc = await setupPeerConnection(call.call_type, () => call.id);
      const offerDesc = JSON.parse(call.offer_sdp) as RTCSessionDescriptionInit;
      await pc.setRemoteDescription(new RTCSessionDescription(offerDesc));

      if (Array.isArray(call.caller_ice_candidates)) {
        appliedIceCountRef.current = call.caller_ice_candidates.length;
        for (const c of call.caller_ice_candidates) {
          await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => undefined);
        }
      }

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await sendSignal(call.id, { action: "answer", answer_sdp: JSON.stringify(answer) });
    } catch {
      await sendSignal(call.id, { action: "failed" });
      cleanupMediaAndPc();
      setErrorMsg("Could not access microphone/camera to answer the call.");
      setPhase("error");
    }
  }

  async function handleRejectIncoming() {
    if (call) {
      await sendSignal(call.id, { action: "reject" });
    }
    cleanupMediaAndPc();
    onClose();
  }

  async function handleEndCall() {
    if (call && ["ringing_out", "connecting", "connected"].includes(phase)) {
      await sendSignal(call.id, { action: phase === "ringing_out" ? "cancel" : "end" });
    }
    cleanupMediaAndPc();
    onClose();
  }

  function toggleMute() {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !muted;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
    setMuted(next);
  }

  function toggleCamera() {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !camOff;
    stream.getVideoTracks().forEach((t) => {
      t.enabled = !next;
    });
    setCamOff(next);
  }

  async function switchCamera() {
    const stream = localStreamRef.current;
    const pc = pcRef.current;
    const isVideoCall = (call?.call_type ?? outgoingRequest?.callType) === "video";
    if (!stream || !pc || !isVideoCall) return;

    setCameraNotice("");
    const currentVideoTrack = stream.getVideoTracks()[0];
    const currentDeviceId = currentVideoTrack?.getSettings()?.deviceId;
    const nextMode = facingMode === "user" ? "environment" : "user";

    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices.filter((d) => d.kind === "videoinput");

      // Stop old track first so mobile/desktop hardware releases the camera lock
      stream.getVideoTracks().forEach((t) => {
        t.stop();
        stream.removeTrack(t);
      });

      let newStream: MediaStream | null = null;
      if (videoInputs.length >= 2) {
        const curIdx = videoInputs.findIndex((d) => d.deviceId === currentDeviceId);
        const nextDevice = videoInputs[(curIdx + 1) % videoInputs.length];
        newStream = await navigator.mediaDevices.getUserMedia({
          video: { deviceId: { exact: nextDevice.deviceId } },
        });
      } else {
        try {
          newStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { exact: nextMode } },
          });
        } catch {
          newStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: nextMode },
          });
        }
      }

      const newTrack = newStream.getVideoTracks()[0];
      if (!newTrack) throw new Error("No video track available");

      const sender = pc.getSenders().find((s) => s.track?.kind === "video");
      if (sender) {
        await sender.replaceTrack(newTrack);
      }

      const updatedStream = new MediaStream([...stream.getAudioTracks(), newTrack]);
      localStreamRef.current = updatedStream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = updatedStream;
      }
      setFacingMode(nextMode);
      setCamOff(false);
    } catch {
      setCameraNotice("Could not switch camera (only one camera may be available).");
      // Attempt to restore previous camera if it was stopped
      try {
        const fallback = await navigator.mediaDevices.getUserMedia({ video: true });
        const restoredTrack = fallback.getVideoTracks()[0];
        if (restoredTrack) {
          const sender = pc.getSenders().find((s) => s.track?.kind === "video");
          if (sender) await sender.replaceTrack(restoredTrack);
          const updatedStream = new MediaStream([...stream.getAudioTracks(), restoredTrack]);
          localStreamRef.current = updatedStream;
          if (localVideoRef.current) localVideoRef.current.srcObject = updatedStream;
        }
      } catch {
        // Ignore if camera cannot be reopened
      }
    }
  }

  if (phase === "idle") return null;
  const isVideo = (call?.call_type ?? outgoingRequest?.callType) === "video";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${isVideo ? "Video" : "Voice"} consultation call`}
      className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-ink/95 p-5 text-white backdrop-blur-md sm:p-8"
    >
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

      <div className="flex w-full max-w-2xl items-center justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wide text-blush uppercase">
            {isVideo ? "Encrypted Video Consultation" : "Encrypted Voice Consultation"}
          </p>
          <h2 className="mt-1 text-xl font-extrabold">{peerName}</h2>
          <p className="mt-0.5 text-xs text-white/75">
            {phase === "ringing_out" && "Calling…"}
            {phase === "ringing_in" && `Incoming ${isVideo ? "video" : "voice"} call…`}
            {phase === "connecting" && "Connecting media…"}
            {phase === "connected" && `Connected · ${formatCallDuration(durationSecs)}`}
            {(phase === "ended" || phase === "error") && (errorMsg || "Call ended")}
          </p>
          {cameraNotice && <p className="mt-1 text-xs font-medium text-amber-300">{cameraNotice}</p>}
        </div>
      </div>

      {/* Video Stage or Voice Avatar */}
      <div className="relative my-4 flex w-full max-w-2xl flex-1 items-center justify-center overflow-hidden rounded-3xl bg-black/40">
        {isVideo ? (
          <>
            <video ref={remoteVideoRef} autoPlay playsInline className="h-full w-full object-cover" />
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className="absolute right-3 bottom-3 h-32 w-24 rounded-2xl border-2 border-white/40 object-cover shadow-lg sm:h-40 sm:w-28"
            />
          </>
        ) : (
          <div className="flex flex-col items-center gap-4">
            <span className="inline-flex size-24 items-center justify-center rounded-full bg-berry text-2xl font-extrabold text-white ring-8 ring-berry/30">
              {isVideo ? <Video className="size-10" /> : <Phone className="size-10" />}
            </span>
            {phase === "connecting" && <Loader2 className="size-6 animate-spin text-blush" />}
          </div>
        )}
      </div>

      {/* Call Controls */}
      <div className="flex flex-wrap items-center justify-center gap-4 pb-2">
        {phase === "ringing_in" ? (
          <>
            <button
              type="button"
              onClick={handleRejectIncoming}
              className="inline-flex h-14 cursor-pointer items-center gap-2 rounded-full bg-rose-600 px-6 text-sm font-bold text-white hover:bg-rose-700"
            >
              <PhoneOff className="size-5" />
              Decline
            </button>
            <button
              type="button"
              onClick={handleAcceptIncoming}
              className="inline-flex h-14 cursor-pointer items-center gap-2 rounded-full bg-emerald-600 px-6 text-sm font-bold text-white hover:bg-emerald-700"
            >
              {isVideo ? <Video className="size-5" /> : <Phone className="size-5" />}
              Accept
            </button>
          </>
        ) : phase === "ended" || phase === "error" ? (
          <button
            type="button"
            onClick={() => {
              cleanupMediaAndPc();
              onClose();
            }}
            className="inline-flex h-12 cursor-pointer items-center rounded-full bg-white px-6 text-sm font-bold text-ink hover:bg-soft"
          >
            Return to Chat
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? "Unmute microphone" : "Mute microphone"}
              className={`inline-flex size-13 cursor-pointer items-center justify-center rounded-full transition-colors ${
                muted ? "bg-white text-ink" : "bg-white/15 text-white hover:bg-white/25"
              }`}
            >
              {muted ? <MicOff className="size-5" /> : <Mic className="size-5" />}
            </button>

            {isVideo && (
              <>
                <button
                  type="button"
                  onClick={toggleCamera}
                  aria-label={camOff ? "Turn camera on" : "Turn camera off"}
                  className={`inline-flex size-13 cursor-pointer items-center justify-center rounded-full transition-colors ${
                    camOff ? "bg-white text-ink" : "bg-white/15 text-white hover:bg-white/25"
                  }`}
                >
                  {camOff ? <CameraOff className="size-5" /> : <Camera className="size-5" />}
                </button>
                <button
                  type="button"
                  onClick={switchCamera}
                  aria-label="Switch camera"
                  className="inline-flex size-13 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
                >
                  <RefreshCw className="size-5" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handleEndCall}
              aria-label="End call"
              className="inline-flex size-14 cursor-pointer items-center justify-center rounded-full bg-rose-600 text-white hover:bg-rose-700"
            >
              <PhoneOff className="size-6" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
