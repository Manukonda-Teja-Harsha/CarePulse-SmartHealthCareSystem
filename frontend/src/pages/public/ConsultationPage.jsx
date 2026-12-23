import { useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import {
  Video, VideoOff, Mic, MicOff, PhoneOff, ShieldCheck,
  Copy, Check, User, Wifi, AlertCircle
} from 'lucide-react';
import { http } from '../../services/http';
import { cn } from '../../lib/utils';

const RTC_CONFIG = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};

export default function ConsultationPage() {
  const { appointmentId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const role = searchParams.get('role') === 'doctor' ? 'doctor' : 'patient';
  const partnerRole = role === 'doctor' ? 'patient' : 'doctor';

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const channelRef = useRef(null);
  const pendingCandidatesRef = useRef([]);

  const [camOn, setCamOn] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [hasLocalVideo, setHasLocalVideo] = useState(false);
  const [hasLocalAudio, setHasLocalAudio] = useState(false);
  const [hasRemoteStream, setHasRemoteStream] = useState(false);
  const [status, setStatus] = useState('initializing'); // initializing | waiting | connecting | connected | ended
  const [mediaNotice, setMediaNotice] = useState('');
  const [seconds, setSeconds] = useState(0);
  const [copied, setCopied] = useState(false);

  const [meta, setMeta] = useState({
    doctorName: 'CarePulse Physician',
    patientName: 'Patient',
    time: 'Scheduled',
    date: 'Today',
    isOffline: false,
  });

  useEffect(() => {
    let active = true;
    http.get('/appointments')
      .then((rows) => {
        if (!active || !Array.isArray(rows)) return;
        const apt = rows.find((a) => String(a.id) === String(appointmentId));
        if (!apt) return;
        setMeta({
          doctorName: apt.doctorName || 'CarePulse Physician',
          patientName: apt.patientName || 'Patient',
          time: apt.time || 'Scheduled',
          date: apt.date || 'Today',
          isOffline: String(apt.mode || '').toUpperCase() !== 'VIDEO',
        });
      })
      .catch(() => {});
    return () => { active = false; };
  }, [appointmentId]);

  const selfName = role === 'doctor' ? meta.doctorName : meta.patientName;
  const partnerName = role === 'doctor' ? meta.patientName : meta.doctorName;

  useEffect(() => {
    if (meta.isOffline) return;
    let disposed = false;

    const sendSignal = (type, payload = {}) => {
      try {
        channelRef.current?.postMessage({ type, from: role, payload, at: Date.now() });
      } catch {
        // channel already closed
      }
    };

    const flushCandidates = async (pc) => {
      const queued = pendingCandidatesRef.current.splice(0);
      for (const candidate of queued) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch {
          // ignore stale candidate
        }
      }
    };

    const createPeer = () => {
      if (pcRef.current) return pcRef.current;
      const pc = new RTCPeerConnection(RTC_CONFIG);

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach(track => {
          pc.addTrack(track, localStreamRef.current);
        });
      }

      pc.onicecandidate = (e) => {
        if (e.candidate) sendSignal('ICE', e.candidate.toJSON());
      };

      pc.ontrack = (e) => {
        const [stream] = e.streams;
        if (remoteVideoRef.current && stream) {
          remoteVideoRef.current.srcObject = stream;
          setHasRemoteStream(true);
          setStatus('connected');
        }
      };

      pc.onconnectionstatechange = () => {
        const st = pc.connectionState;
        if (st === 'connected') setStatus('connected');
        else if (st === 'connecting') setStatus('connecting');
        else if (st === 'disconnected' || st === 'failed') {
          setHasRemoteStream(false);
          setStatus('waiting');
        }
      };

      pcRef.current = pc;
      return pc;
    };

    const resetPeer = () => {
      if (pcRef.current) {
        pcRef.current.close();
        pcRef.current = null;
      }
      pendingCandidatesRef.current = [];
      if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
      setHasRemoteStream(false);
    };

    async function init() {
      // 1. Open camera & mic gracefully (even if second tab can't grab webcam, still join call!)
      try {
        if (navigator.mediaDevices?.getUserMedia) {
          const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
          if (disposed) {
            stream.getTracks().forEach(t => t.stop());
            return;
          }
          localStreamRef.current = stream;
          if (localVideoRef.current) localVideoRef.current.srcObject = stream;
          setHasLocalVideo(stream.getVideoTracks().length > 0);
          setHasLocalAudio(stream.getAudioTracks().length > 0);
        } else {
          setMediaNotice('Browser does not support camera access — joined in view-only mode.');
        }
      } catch (err) {
        const msg = err?.name === 'NotReadableError'
          ? 'Camera is used by the other window — joined in receive-only mode so you can still test video.'
          : err?.name === 'NotAllowedError'
            ? 'Camera permission denied — allow camera in browser bar to send your video.'
            : 'No webcam detected — joined without local camera.';
        if (!disposed) setMediaNotice(msg);
      }

      if (disposed) return;

      // 2. Connect BroadcastChannel signaling (swap to SSE/WebSocket when Spring Boot starts)
      const ch = new BroadcastChannel(`carepulse-webrtc-${appointmentId}`);
      channelRef.current = ch;
      setStatus('waiting');

      ch.onmessage = async (event) => {
        const msg = event.data;
        if (!msg || msg.from === role || disposed) return;

        try {
          if (msg.type === 'READY') {
            // Doctor always creates the offer to avoid SDP glare race conditions
            if (role === 'doctor') {
              resetPeer();
              const pc = createPeer();
              setStatus('connecting');
              const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
              await pc.setLocalDescription(offer);
              sendSignal('OFFER', offer);
            } else {
              // Remind Doctor we are here
              sendSignal('READY');
            }
          } else if (msg.type === 'OFFER') {
            resetPeer();
            const pc = createPeer();
            setStatus('connecting');
            await pc.setRemoteDescription(new RTCSessionDescription(msg.payload));
            await flushCandidates(pc);
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            sendSignal('ANSWER', answer);
          } else if (msg.type === 'ANSWER') {
            const pc = pcRef.current;
            if (pc && pc.signalingState !== 'stable') {
              await pc.setRemoteDescription(new RTCSessionDescription(msg.payload));
              await flushCandidates(pc);
            }
          } else if (msg.type === 'ICE') {
            const pc = pcRef.current;
            if (pc && pc.remoteDescription) {
              await pc.addIceCandidate(new RTCIceCandidate(msg.payload));
            } else {
              pendingCandidatesRef.current.push(msg.payload);
            }
          } else if (msg.type === 'BYE') {
            resetPeer();
            setStatus('waiting');
          }
        } catch {
          // ignore transient negotiation errors
        }
      };

      // Announce presence
      sendSignal('READY');
    }

    init();

    const timer = setInterval(() => {
      setSeconds(s => s + 1);
    }, 1000);

    return () => {
      disposed = true;
      clearInterval(timer);
      sendSignal('BYE');
      channelRef.current?.close();
      channelRef.current = null;
      resetPeer();
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach(t => t.stop());
        localStreamRef.current = null;
      }
    };
  }, [appointmentId, role, meta.isOffline]);

  const toggleCam = () => {
    const next = !camOn;
    setCamOn(next);
    localStreamRef.current?.getVideoTracks().forEach(t => { t.enabled = next; });
  };

  const toggleMic = () => {
    const next = !micOn;
    setMicOn(next);
    localStreamRef.current?.getAudioTracks().forEach(t => { t.enabled = next; });
  };

  const handleEndCall = () => {
    setStatus('ended');
    try {
      channelRef.current?.postMessage({ type: 'BYE', from: role });
    } catch {
      // ignore
    }
    localStreamRef.current?.getTracks().forEach(t => t.stop());
    pcRef.current?.close();
    if (window.opener && !window.opener.closed) {
      window.close();
    } else {
      navigate(role === 'doctor' ? '/doctor/schedule' : '/patient/appointments');
    }
  };

  const copyPartnerLink = async () => {
    const link = `${window.location.origin}/consultation/${appointmentId}?role=${partnerRole}`;
    await navigator.clipboard?.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const formatTimer = (sec) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  if (meta.isOffline) {
    return (
      <div className="min-h-screen bg-[#050507] text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full mac-surface rounded-[2rem] p-8 text-center space-y-4">
          <AlertCircle className="w-10 h-10 text-amber-400 mx-auto" />
          <h1 className="text-xl font-display font-medium">Offline Clinic Consultation</h1>
          <p className="text-sm text-white/60">
            Camera consultation is enabled strictly for <strong>Online Video Consultations</strong>. For in-person visits, use <strong>Signal Reception</strong> to call the next patient.
          </p>
          <button
            type="button"
            onClick={() => (window.opener ? window.close() : navigate(-1))}
            className="h-10 px-6 rounded-full bg-white text-neutral-950 text-sm font-semibold"
          >
            Close Window
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050507] text-white flex flex-col p-4 sm:p-5 gap-4">
      {/* Compact Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-white/[0.04] border border-white/[0.08]">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[11px] font-mono">
            <span
              className={cn(
                'w-2 h-2 rounded-full',
                status === 'connected' ? 'bg-emerald-400 animate-pulse' :
                status === 'connecting' ? 'bg-sky-400 animate-pulse' :
                'bg-amber-400 animate-pulse'
              )}
            />
            <span className="uppercase tracking-wider text-teal-400">
              {status === 'connected' ? 'Live P2P Connected' :
               status === 'connecting' ? 'Connecting...' :
               `Waiting for ${partnerRole}`}
            </span>
            <span className="text-white/40">· {formatTimer(seconds)}</span>
          </div>
          <h1 className="text-sm sm:text-base font-display font-medium truncate mt-0.5">
            {role === 'doctor' ? 'Doctor Room' : 'Patient Room'} · {meta.doctorName} ↔ {meta.patientName}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden sm:inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full bg-teal-500/15 border border-teal-500/30 text-teal-300">
            <ShieldCheck className="w-3.5 h-3.5" /> WebRTC
          </span>
          <button
            type="button"
            onClick={copyPartnerLink}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-white/15 bg-white/[0.04] hover:bg-white/10 text-[11px] font-medium transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : `Copy ${partnerRole === 'doctor' ? 'Doctor' : 'Patient'} Link`}
          </button>
        </div>
      </header>

      {mediaNotice && (
        <div className="px-4 py-2.5 rounded-xl bg-amber-500/10 border border-amber-400/25 text-xs text-amber-200 flex items-center gap-2">
          <Wifi className="w-4 h-4 shrink-0 text-amber-300" />
          <span>{mediaNotice}</span>
        </div>
      )}

      {/* Side-by-Side 2-Panel Video Stage */}
      <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4 min-h-[260px]">
        {/* Remote Peer Video */}
        <div className="relative rounded-[1.5rem] bg-neutral-950 border border-white/[0.1] overflow-hidden flex items-center justify-center min-h-[220px]">
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className={cn(
              'w-full h-full object-cover transition-opacity duration-300',
              hasRemoteStream ? 'opacity-100' : 'opacity-0'
            )}
          />
          {!hasRemoteStream && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center">
              <div className="w-16 h-16 rounded-full bg-white/[0.05] border border-white/10 flex items-center justify-center">
                <User className="w-7 h-7 text-teal-400" />
              </div>
              <div>
                <p className="text-sm font-medium text-white">{partnerName}</p>
                <p className="text-xs text-white/50 mt-0.5">
                  Open the <span className="capitalize text-teal-300">{partnerRole}</span> window to connect live video.
                </p>
              </div>
            </div>
          )}
          <span className="absolute bottom-3 left-3 px-3 py-1 rounded-full bg-black/65 backdrop-blur-md border border-white/10 text-[11px] font-medium">
            {partnerRole === 'doctor' ? 'Doctor' : 'Patient'} · {partnerName}
          </span>
        </div>

        {/* Local Self Video */}
        <div className="relative rounded-[1.5rem] bg-neutral-950 border border-teal-500/25 overflow-hidden flex items-center justify-center min-h-[220px]">
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className={cn(
              'w-full h-full object-cover scale-x-[-1] transition-opacity duration-300',
              hasLocalVideo && camOn ? 'opacity-100' : 'opacity-0'
            )}
          />
          {(!hasLocalVideo || !camOn) && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center">
              <div className="w-16 h-16 rounded-full bg-teal-500/15 border border-teal-400/30 flex items-center justify-center">
                <VideoOff className="w-7 h-7 text-teal-300" />
              </div>
              <p className="text-xs text-white/60">
                {!hasLocalVideo ? 'Receive-only mode (no camera)' : 'Your camera is off'}
              </p>
            </div>
          )}
          <span className="absolute bottom-3 left-3 px-3 py-1 rounded-full bg-black/65 backdrop-blur-md border border-white/10 text-[11px] font-medium text-teal-300">
            You ({role === 'doctor' ? 'Doctor' : 'Patient'}) · {selfName}
          </span>
        </div>
      </div>

      {/* Controls Bar */}
      <footer className="flex items-center justify-center gap-3 py-3 rounded-2xl bg-white/[0.04] border border-white/[0.08]">
        <button
          type="button"
          onClick={toggleMic}
          disabled={!hasLocalAudio}
          aria-label={micOn ? 'Mute microphone' : 'Unmute microphone'}
          className={cn(
            'w-12 h-12 rounded-full flex items-center justify-center border transition-colors disabled:opacity-40',
            micOn
              ? 'bg-white/[0.08] border-white/15 text-white hover:bg-white/15'
              : 'bg-red-500/20 border-red-500/40 text-red-400'
          )}
        >
          {micOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
        </button>

        <button
          type="button"
          onClick={toggleCam}
          disabled={!hasLocalVideo}
          aria-label={camOn ? 'Turn camera off' : 'Turn camera on'}
          className={cn(
            'w-12 h-12 rounded-full flex items-center justify-center border transition-colors disabled:opacity-40',
            camOn
              ? 'bg-white/[0.08] border-white/15 text-white hover:bg-white/15'
              : 'bg-red-500/20 border-red-500/40 text-red-400'
          )}
        >
          {camOn ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
        </button>

        <button
          type="button"
          onClick={handleEndCall}
          className="h-12 px-6 rounded-full bg-red-600 hover:bg-red-500 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
        >
          <PhoneOff className="w-4 h-4" /> End Call
        </button>
      </footer>
    </div>
  );
}
