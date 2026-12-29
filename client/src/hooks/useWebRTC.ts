import { useCallback, useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import type { ActionResult, VoiceConnectionState } from '../types/lobby';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

const SPEAKING_THRESHOLD = 0.022;
const SPEAKING_HOLD_MS = 280;

export interface UseWebRTCReturn {
  voiceState: VoiceConnectionState;
  isMuted: boolean;
  hasMic: boolean;
  isLocalSpeaking: boolean;
  connectedPeerCount: number;
  voiceError: string | null;
  audioBlocked: boolean;
  joinVoice: (startMuted?: boolean) => Promise<void>;
  leaveVoice: () => void;
  toggleMute: () => Promise<void>;
  unlockAudio: () => void;
}

export function useWebRTC(
  socket: Socket | null,
  inRoom: boolean,
  isHostMuted = false,
  hostMutedSocketIds: string[] = [],
): UseWebRTCReturn {
  const [voiceState, setVoiceState] = useState<VoiceConnectionState>('disconnected');
  const [isMuted, setIsMuted] = useState(true);
  const [hasMic, setHasMic] = useState(false);
  const [isLocalSpeaking, setIsLocalSpeaking] = useState(false);
  const [connectedPeerCount, setConnectedPeerCount] = useState(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [audioBlocked, setAudioBlocked] = useState(false);

  const inVoiceRef = useRef(false);
  const isMutedRef = useRef(true);
  const isHostMutedRef = useRef(isHostMuted);
  const hostMutedSocketsRef = useRef<Set<string>>(new Set(hostMutedSocketIds));
  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const remoteAudiosRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserIntervalRef = useRef<number | null>(null);
  const lastSpokeAtRef = useRef(0);
  const localSpeakingRef = useRef(false);

  const updatePeerCount = useCallback(() => {
    let count = 0;
    peersRef.current.forEach((pc) => {
      if (pc.connectionState === 'connected' || pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
        count += 1;
      }
    });
    setConnectedPeerCount(count);
  }, []);

  const cleanupPeer = useCallback(
    (peerId: string) => {
      const pc = peersRef.current.get(peerId);
      if (pc) {
        pc.ontrack = null;
        pc.onicecandidate = null;
        pc.onconnectionstatechange = null;
        pc.oniceconnectionstatechange = null;
        pc.close();
        peersRef.current.delete(peerId);
      }
      pendingIceRef.current.delete(peerId);

      const audio = remoteAudiosRef.current.get(peerId);
      if (audio) {
        audio.pause();
        audio.srcObject = null;
        audio.remove();
        remoteAudiosRef.current.delete(peerId);
      }
      updatePeerCount();
    },
    [updatePeerCount],
  );

  const stopAudioMonitor = useCallback(() => {
    if (analyserIntervalRef.current !== null) {
      window.clearInterval(analyserIntervalRef.current);
      analyserIntervalRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    if (localSpeakingRef.current) {
      localSpeakingRef.current = false;
      setIsLocalSpeaking(false);
      socket?.emit('voice:speaking', { isSpeaking: false });
    }
  }, [socket]);

  const startAudioMonitor = useCallback(
    (stream: MediaStream, existingCtx?: AudioContext | null) => {
      stopAudioMonitor();
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      try {
        const ctx = existingCtx && existingCtx.state !== 'closed' ? existingCtx : new AudioCtx();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        analyser.smoothingTimeConstant = 0.6;
        source.connect(analyser);

        audioContextRef.current = ctx;
        const buffer = new Uint8Array(analyser.fftSize);

        analyserIntervalRef.current = window.setInterval(() => {
          if (!inVoiceRef.current || isMutedRef.current) {
            if (localSpeakingRef.current) {
              localSpeakingRef.current = false;
              setIsLocalSpeaking(false);
              socket?.emit('voice:speaking', { isSpeaking: false });
            }
            return;
          }

          if (ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
          }

          analyser.getByteTimeDomainData(buffer);
          let sumSquares = 0;
          for (let i = 0; i < buffer.length; i += 1) {
            const normalized = (buffer[i] - 128) / 128;
            sumSquares += normalized * normalized;
          }
          const rms = Math.sqrt(sumSquares / buffer.length);
          const now = Date.now();

          if (rms > SPEAKING_THRESHOLD) {
            lastSpokeAtRef.current = now;
            if (!localSpeakingRef.current) {
              localSpeakingRef.current = true;
              setIsLocalSpeaking(true);
              socket?.emit('voice:speaking', { isSpeaking: true });
            }
          } else if (localSpeakingRef.current && now - lastSpokeAtRef.current > SPEAKING_HOLD_MS) {
            localSpeakingRef.current = false;
            setIsLocalSpeaking(false);
            socket?.emit('voice:speaking', { isSpeaking: false });
          }
        }, 100);
      } catch {
        // 瀏覽器不支援 Web Audio 時略過音量偵測，不影響通話
      }
    },
    [socket, stopAudioMonitor],
  );

  const flushPendingIce = useCallback(async (peerId: string, pc: RTCPeerConnection) => {
    const queued = pendingIceRef.current.get(peerId);
    if (!queued || queued.length === 0) return;
    pendingIceRef.current.delete(peerId);
    for (const candidate of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // 忽略失效的 candidate
      }
    }
  }, []);

  const createPeerConnection = useCallback(
    (peerId: string): RTCPeerConnection => {
      cleanupPeer(peerId);

      const pc = new RTCPeerConnection(RTC_CONFIG);
      peersRef.current.set(peerId, pc);

      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getAudioTracks()) {
          pc.addTrack(track, localStreamRef.current);
        }
      } else {
        // 無麥克風時以僅收聽模式建立音訊接收通道
        pc.addTransceiver('audio', { direction: 'recvonly' });
      }

      pc.onicecandidate = (event) => {
        if (event.candidate && socket) {
          socket.emit('webrtc:ice-candidate', {
            targetId: peerId,
            candidate: event.candidate.toJSON(),
          });
        }
      };

      pc.ontrack = (event) => {
        const remoteStream = event.streams[0] ?? new MediaStream([event.track]);
        let audio = remoteAudiosRef.current.get(peerId);
        if (!audio) {
          audio = document.createElement('audio');
          audio.autoplay = true;
          audio.setAttribute('playsinline', 'true');
          audio.setAttribute('webkit-playsinline', 'true');
          audio.style.display = 'none';
          document.body.appendChild(audio);
          remoteAudiosRef.current.set(peerId, audio);
        }
        audio.srcObject = remoteStream;
        audio.muted = hostMutedSocketsRef.current.has(peerId);
        audio
          .play()
          .then(() => {
            setAudioBlocked(false);
          })
          .catch(() => {
            // 手機瀏覽器若阻擋自動播放，提供按鈕讓使用者點擊解鎖
            setAudioBlocked(true);
          });
      };

      pc.onconnectionstatechange = () => {
        updatePeerCount();
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          cleanupPeer(peerId);
        }
      };

      pc.oniceconnectionstatechange = () => {
        updatePeerCount();
      };

      return pc;
    },
    [cleanupPeer, socket, updatePeerCount],
  );

  const leaveVoice = useCallback(() => {
    const wasInVoice = inVoiceRef.current;
    inVoiceRef.current = false;
    isMutedRef.current = true;

    stopAudioMonitor();

    Array.from(peersRef.current.keys()).forEach((peerId) => {
      cleanupPeer(peerId);
    });

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }

    setVoiceState('disconnected');
    setIsMuted(true);
    setHasMic(false);
    setConnectedPeerCount(0);
    setVoiceError(null);
    setAudioBlocked(false);

    if (wasInVoice && socket?.connected) {
      socket.emit('voice:leave');
    }
  }, [cleanupPeer, socket, stopAudioMonitor]);

  const joinVoice = useCallback(
    async (startMuted = false) => {
      if (!socket || !socket.connected || !inRoom) {
        setVoiceError('請先進入房間後再開啟語音');
        return;
      }
      if (inVoiceRef.current) return;

      setVoiceError(null);
      setVoiceState('connecting');

      // 在使用者點擊手勢內預先建立並解鎖 AudioContext（提升 iOS Safari 相容性）
      let unlockedCtx: AudioContext | null = null;
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        try {
          unlockedCtx = new AudioCtx();
          if (unlockedCtx.state === 'suspended') {
            unlockedCtx.resume().catch(() => {});
          }
        } catch {
          unlockedCtx = null;
        }
      }

      let stream: MediaStream | null = null;
      let micAvailable = false;
      let fallbackNotice: string | null = null;

      if (!window.isSecureContext) {
        fallbackNotice = '目前網址非 HTTPS 安全連線，請改用 https:// 開頭網址開啟語音（目前為僅收聽模式）';
      } else if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
            video: false,
          });
          micAvailable = true;
        } catch (err) {
          const errorName = err instanceof Error ? err.name : '';
          if (errorName === 'NotAllowedError' || errorName === 'PermissionDeniedError') {
            fallbackNotice = '麥克風權限被拒絕，已切換為「僅收聽模式」';
          } else if (errorName === 'NotFoundError' || errorName === 'DevicesNotFoundError') {
            fallbackNotice = '未偵測到麥克風裝置，已切換為「僅收聽模式」';
          } else {
            fallbackNotice = '無法存取麥克風（請確認網址為 https:// 並允許麥克風權限），已切換為「僅收聽模式」';
          }
        }
      } else {
        fallbackNotice = '此瀏覽器環境不支援麥克風存取，已切換為「僅收聽模式」';
      }

      const initialMuted = isHostMutedRef.current ? true : micAvailable ? startMuted : true;

      if (stream) {
        stream.getAudioTracks().forEach((track) => {
          track.enabled = !initialMuted;
        });
        localStreamRef.current = stream;
        startAudioMonitor(stream, unlockedCtx);
      } else if (unlockedCtx) {
        unlockedCtx.close().catch(() => {});
      }

      inVoiceRef.current = true;
      isMutedRef.current = initialMuted;
      setHasMic(micAvailable);
      setIsMuted(initialMuted);
      setVoiceError(
        isHostMutedRef.current
          ? '房長已將您的麥克風靜音，已以僅收聽模式加入語音'
          : fallbackNotice,
      );

      socket.emit(
        'voice:join',
        { isMuted: initialMuted, hasMic: micAvailable },
        async (res: ActionResult<{ peers: string[]; forcedMuted?: boolean }>) => {
          if (!res?.ok || !res.data) {
            leaveVoice();
            setVoiceState('error');
            setVoiceError(res?.error || '加入語音失敗');
            return;
          }

          if (res.data.forcedMuted) {
            isMutedRef.current = true;
            setIsMuted(true);
            localStreamRef.current?.getAudioTracks().forEach((track) => {
              track.enabled = false;
            });
          }

          setVoiceState('connected');

          // 主動向已在語音中的每位成員發送 Offer，避免雙向衝突
          for (const peerId of res.data.peers) {
            try {
              const pc = createPeerConnection(peerId);
              const offer = await pc.createOffer();
              await pc.setLocalDescription(offer);
              socket.emit('webrtc:offer', { targetId: peerId, sdp: offer });
            } catch {
              cleanupPeer(peerId);
            }
          }
        },
      );
    },
    [cleanupPeer, createPeerConnection, inRoom, leaveVoice, socket, startAudioMonitor],
  );

  const toggleMute = useCallback(async () => {
    if (isHostMutedRef.current) {
      setVoiceError('房長已將您的麥克風靜音（不在牌桌上僅能收聽）');
      return;
    }
    if (!inVoiceRef.current) {
      await joinVoice(false);
      return;
    }
    if (!localStreamRef.current) {
      setVoiceError('目前為僅收聽模式，無法開啟麥克風');
      return;
    }

    const nextMuted = !isMutedRef.current;
    isMutedRef.current = nextMuted;
    setIsMuted(nextMuted);

    localStreamRef.current.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });

    if (nextMuted && localSpeakingRef.current) {
      localSpeakingRef.current = false;
      setIsLocalSpeaking(false);
      socket?.emit('voice:speaking', { isSpeaking: false });
    }

    socket?.emit('voice:mute', { isMuted: nextMuted });
  }, [joinVoice, socket]);

  const unlockAudio = useCallback(() => {
    remoteAudiosRef.current.forEach((audio) => {
      audio.play().catch(() => {});
    });
    if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume().catch(() => {});
    }
    setAudioBlocked(false);
  }, []);

  // 監聽 WebRTC 信令事件
  useEffect(() => {
    if (!socket) return;

    const handleOffer = async ({ fromId, sdp }: { fromId: string; sdp: RTCSessionDescriptionInit }) => {
      if (!inVoiceRef.current) return;
      try {
        const pc = createPeerConnection(fromId);
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        await flushPendingIce(fromId, pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('webrtc:answer', { targetId: fromId, sdp: answer });
      } catch {
        cleanupPeer(fromId);
      }
    };

    const handleAnswer = async ({ fromId, sdp }: { fromId: string; sdp: RTCSessionDescriptionInit }) => {
      const pc = peersRef.current.get(fromId);
      if (!pc) return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        await flushPendingIce(fromId, pc);
      } catch {
        cleanupPeer(fromId);
      }
    };

    const handleIceCandidate = async ({
      fromId,
      candidate,
    }: {
      fromId: string;
      candidate: RTCIceCandidateInit;
    }) => {
      const pc = peersRef.current.get(fromId);
      if (pc && pc.remoteDescription) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch {
          // 忽略無效 candidate
        }
      } else {
        const list = pendingIceRef.current.get(fromId) ?? [];
        list.push(candidate);
        pendingIceRef.current.set(fromId, list);
      }
    };

    const handlePeerLeft = ({ peerId }: { peerId: string }) => {
      cleanupPeer(peerId);
    };

    const handleSocketDisconnect = () => {
      if (inVoiceRef.current) {
        leaveVoice();
      }
    };

    socket.on('webrtc:offer', handleOffer);
    socket.on('webrtc:answer', handleAnswer);
    socket.on('webrtc:ice-candidate', handleIceCandidate);
    socket.on('voice:peer-left', handlePeerLeft);
    socket.on('disconnect', handleSocketDisconnect);

    return () => {
      socket.off('webrtc:offer', handleOffer);
      socket.off('webrtc:answer', handleAnswer);
      socket.off('webrtc:ice-candidate', handleIceCandidate);
      socket.off('voice:peer-left', handlePeerLeft);
      socket.off('disconnect', handleSocketDisconnect);
    };
  }, [cleanupPeer, createPeerConnection, flushPendingIce, leaveVoice, socket]);

  // 同步房長強制靜音狀態：一旦被房長靜音，立即關閉本地麥克風並停止講話狀態
  useEffect(() => {
    isHostMutedRef.current = isHostMuted;
    if (isHostMuted && inVoiceRef.current) {
      isMutedRef.current = true;
      setIsMuted(true);
      localStreamRef.current?.getAudioTracks().forEach((track) => {
        track.enabled = false;
      });
      if (localSpeakingRef.current) {
        localSpeakingRef.current = false;
        setIsLocalSpeaking(false);
        socket?.emit('voice:speaking', { isSpeaking: false });
      }
    }
  }, [isHostMuted, socket]);

  // 雙重保險：房內成員直接將被房長靜音者的遠端音軌靜音，解除後立即恢復
  useEffect(() => {
    const nextSet = new Set(hostMutedSocketIds);
    hostMutedSocketsRef.current = nextSet;
    remoteAudiosRef.current.forEach((audio, peerId) => {
      audio.muted = nextSet.has(peerId);
    });
  }, [hostMutedSocketIds]);

  // 離開房間時自動掛斷語音
  useEffect(() => {
    if (!inRoom && inVoiceRef.current) {
      leaveVoice();
    }
  }, [inRoom, leaveVoice]);

  // 離開頁面時自動釋放資源
  useEffect(() => {
    return () => {
      leaveVoice();
    };
  }, [leaveVoice]);

  return {
    voiceState,
    isMuted,
    hasMic,
    isLocalSpeaking,
    connectedPeerCount,
    voiceError,
    audioBlocked,
    joinVoice,
    leaveVoice,
    toggleMute,
    unlockAudio,
  };
}
