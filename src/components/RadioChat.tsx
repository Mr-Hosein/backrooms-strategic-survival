import React, { useState, useEffect, useRef } from "react";
import { Player, Level, ChatMessage, Survivor } from "../types";
import { sound } from "../utils/audio";
import { Radio, Mic, MicOff, Send, HelpCircle, Activity } from "lucide-react";

interface RadioChatProps {
  player: Player;
  level: Level;
  chatLogs: ChatMessage[];
  setChatLogs: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  addLog: (text: string, type: "system" | "survivor" | "player" | "anomaly") => void;
  micActive: boolean;
  setMicActive: React.Dispatch<React.SetStateAction<boolean>>;
  micVolume: number;
  setMicVolume: React.Dispatch<React.SetStateAction<number>>;
  triggerSurvivorResponse: (userMessage: string) => void;
}

export const RadioChat: React.FC<RadioChatProps> = ({
  player,
  level,
  chatLogs,
  setChatLogs,
  addLog,
  micActive,
  setMicActive,
  micVolume,
  setMicVolume,
  triggerSurvivorResponse,
}) => {
  const [inputText, setInputText] = useState("");
  const [frequency, setFrequency] = useState(144.1); // default squad channel
  const [isSearching, setIsSearching] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const dataArrayRef = useRef<Uint8Array | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastAlerTime = useRef<number>(0);

  // Survivor in the level (broadcast)
  const levelSurvivor = level.survivors[0];

  // Set up mic detection
  useEffect(() => {
    let animationId: number;

    const setupMic = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;

        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        const audioCtx = new AudioContextClass();
        audioContextRef.current = audioCtx;

        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        analyserRef.current = analyser;

        source.connect(analyser);

        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        dataArrayRef.current = dataArray;

        const checkVolume = () => {
          if (!analyserRef.current || !dataArrayRef.current) return;
          analyserRef.current.getByteFrequencyData(dataArrayRef.current);

          // Get average amplitude
          let sum = 0;
          for (let i = 0; i < dataArrayRef.current.length; i++) {
            sum += dataArrayRef.current[i];
          }
          const average = sum / dataArrayRef.current.length;
          const normalizedVol = average / 128; // scale 0 to 1
          setMicVolume(normalizedVol);

          // Alert mechanics: if player speaks loudly (normalizedVol > 0.35)
          // we make noise and alert nearby hostile entities to chase player!
          const now = Date.now();
          if (normalizedVol > 0.35 && now - lastAlerTime.current > 2500) {
            lastAlerTime.current = now;
            addLog("📣 Your voice triggered proximity alerts! Nearby entities heard you!", "player");
            sound.playRadioStatic(300, 20);
          }

          animationId = requestAnimationFrame(checkVolume);
        };

        checkVolume();
      } catch (err) {
        console.warn("Microphone access denied or unavailable:", err);
        setMicActive(false);
      }
    };

    if (micActive) {
      setupMic();
    } else {
      // Cleanup
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
      setMicVolume(0);
    }

    return () => {
      if (animationId) cancelAnimationFrame(animationId);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, [micActive]);

  // Handle frequency scanner clicks
  const changeFrequency = (offset: number) => {
    sound.playClick();
    setFrequency((prev) => parseFloat(Math.max(130.0, Math.min(160.0, prev + offset)).toFixed(1)));
  };

  // Sync scan to level survivor frequency
  const scanForFrequency = () => {
    if (!levelSurvivor) return;
    setIsSearching(true);
    sound.playRadioStatic(1200, 10);

    setTimeout(() => {
      setFrequency(levelSurvivor.frequency);
      setIsSearching(false);
      sound.playRadioBeep();
      addLog(`📡 SQUAD RADIO: Signal locked on channel ${levelSurvivor.frequency} MHz.`, "system");
    }, 1500);
  };

  // Transmit text message
  const handleTransmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    sound.playRadioBeep();

    // 1. Log player's sent message
    const playerMsg: ChatMessage = {
      id: `msg_player_${Date.now()}`,
      sender: "SQUAD DISPATCH (YOU)",
      text: inputText,
      frequency,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      type: "player",
      signalStrength: 100,
    };

    setChatLogs((prev) => [...prev, playerMsg]);
    setInputText("");

    // 2. Trigger Gemini-powered response from proximity survivor
    triggerSurvivorResponse(inputText);
  };

  // Get active signal strength of level survivor
  const getSignalStrength = (): number => {
    if (!levelSurvivor) return 0;
    // Strength is based on player distance to survivor and frequency match!
    const isFreqMatch = Math.abs(frequency - levelSurvivor.frequency) < 0.05;
    if (!isFreqMatch) return 0;

    const dx = player.x - levelSurvivor.x;
    const dy = player.y - levelSurvivor.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    // full signal at <= 1 cells, fades out to 0 at 16 cells
    const strength = Math.max(0, Math.min(100, 100 - (dist / 16) * 100));
    return Math.round(strength);
  };

  const currentSignal = getSignalStrength();

  return (
    <div className="flex flex-col h-full bg-stone-900 border-2 border-stone-800 p-4 rounded-lg text-stone-200 font-mono">
      {/* Radio Header HUD */}
      <div className="flex justify-between items-center bg-stone-950 p-2 rounded border border-stone-800 mb-3 text-2xs">
        <div className="flex items-center gap-1.5">
          <Radio className="w-4 h-4 text-amber-500 animate-pulse" />
          <span className="text-stone-400">TRANSMITTER FREQ CONSOLE</span>
        </div>
        <div className="flex items-center gap-3">
          {/* Signal Indicator bar */}
          <div className="flex items-center gap-1">
            <span className="text-stone-500">SIG:</span>
            <div className="flex gap-0.5 items-end h-3 w-10">
              <div className={`w-1.5 h-1 rounded-2xs ${currentSignal > 10 ? "bg-amber-500" : "bg-stone-800"}`} />
              <div className={`w-1.5 h-1.5 rounded-2xs ${currentSignal > 30 ? "bg-amber-500" : "bg-stone-800"}`} />
              <div className={`w-1.5 h-2 rounded-2xs ${currentSignal > 60 ? "bg-amber-500" : "bg-stone-800"}`} />
              <div className={`w-1.5 h-2.5 rounded-2xs ${currentSignal > 80 ? "bg-amber-500" : "bg-stone-800"}`} />
            </div>
            <span className="font-bold text-amber-500">{currentSignal}%</span>
          </div>
        </div>
      </div>

      {/* Frequency Tuning Dial */}
      <div className="grid grid-cols-12 gap-2 mb-3 bg-stone-950 p-2 rounded border border-stone-800/60">
        <div className="col-span-5 flex justify-between items-center bg-stone-900 border border-stone-850 px-2 rounded">
          <button
            onClick={() => changeFrequency(-0.1)}
            className="text-stone-500 hover:text-white font-bold text-xs"
          >
            ◀
          </button>
          <span className="text-sm font-bold text-amber-400 tracking-widest">{frequency.toFixed(1)} MHz</span>
          <button
            onClick={() => changeFrequency(0.1)}
            className="text-stone-500 hover:text-white font-bold text-xs"
          >
            ▶
          </button>
        </div>

        <button
          onClick={scanForFrequency}
          disabled={isSearching}
          className="col-span-4 bg-amber-950/40 text-amber-400 border border-amber-500/30 hover:bg-amber-950/60 active:bg-amber-950/80 rounded py-1 text-3xs font-bold transition flex items-center justify-center gap-1 uppercase"
        >
          <Activity className="w-3 h-3 animate-pulse" />
          {isSearching ? "SCANNING..." : "SCAN SIGNALS"}
        </button>

        {/* Proximity Mic Activate Toggle */}
        <button
          onClick={() => setMicActive(!micActive)}
          className={`col-span-3 border rounded py-1 text-3xs font-bold flex items-center justify-center gap-1 transition-all ${
            micActive
              ? "bg-cyan-950/40 border-cyan-400 text-cyan-400 animate-pulse"
              : "bg-stone-900 border-stone-800 text-stone-500 hover:text-stone-300"
          }`}
        >
          {micActive ? (
            <>
              <Mic className="w-3 h-3" /> MIC: ON
            </>
          ) : (
            <>
              <MicOff className="w-3 h-3" /> MIC: OFF
            </>
          )}
        </button>
      </div>

      {/* Mic Volume Spectrum Graphic */}
      {micActive && (
        <div className="mb-3 bg-stone-950 p-1.5 rounded border border-stone-800/60 flex items-center gap-2">
          <span className="text-4xs text-cyan-500 animate-pulse font-bold tracking-wider uppercase">Proximity voice:</span>
          <div className="flex-1 h-3 bg-stone-900 rounded border border-stone-800 overflow-hidden flex items-center px-0.5">
            <div
              className={`h-2 rounded transition-all duration-75 ${
                micVolume > 0.45 ? "bg-red-500 animate-pulse" : "bg-cyan-400"
              }`}
              style={{ width: `${Math.min(100, micVolume * 150)}%` }}
            />
          </div>
          <span className="text-4xs text-stone-500 font-bold">{Math.round(micVolume * 100)} dB</span>
        </div>
      )}

      {/* Chat Logs Window */}
      <div className="flex-1 min-h-[140px] max-h-[170px] bg-stone-950 rounded border border-stone-800 p-3 overflow-y-auto space-y-2 mb-3">
        {chatLogs.length === 0 ? (
          <div className="text-4xs text-stone-600 flex flex-col items-center justify-center h-full text-center p-3 leading-relaxed">
            <HelpCircle className="w-6 h-6 mb-1 text-stone-700" />
            <span>Walkie-Talkie static hums...</span>
            <span>Match frequency or SCAN signals to locate survivors lost on this floor.</span>
          </div>
        ) : (
          chatLogs.map((msg) => {
            let senderColor = "text-amber-500";
            if (msg.type === "player") senderColor = "text-cyan-400";
            if (msg.type === "anomaly") senderColor = "text-red-500";
            if (msg.type === "system") senderColor = "text-stone-500";

            return (
              <div key={msg.id} className="text-4xs leading-relaxed border-b border-stone-900/40 pb-1.5">
                <div className="flex justify-between items-center text-5xs text-stone-600 mb-0.5">
                  <span className={`${senderColor} font-bold`}>{msg.sender}</span>
                  <span>{msg.timestamp} @ {msg.frequency.toFixed(1)} MHz</span>
                </div>
                <p className="text-stone-300 break-words whitespace-pre-wrap">{msg.text}</p>
              </div>
            );
          })
        )}
      </div>

      {/* Radio Input Form */}
      <form onSubmit={handleTransmit} className="flex gap-2">
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder={
            currentSignal > 10
              ? "Transmit voice text to survivors..."
              : "No connection. Scan frequency first."
          }
          disabled={currentSignal <= 10}
          className="flex-1 bg-stone-950 border border-stone-800 focus:border-amber-500/50 rounded px-2.5 py-1.5 text-xs text-stone-200 font-mono outline-none disabled:opacity-40"
        />
        <button
          type="submit"
          disabled={currentSignal <= 10 || !inputText.trim()}
          className="bg-amber-950/40 hover:bg-amber-950/70 text-amber-400 hover:text-white border border-amber-500/30 px-3.5 rounded flex items-center justify-center transition disabled:opacity-40"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
