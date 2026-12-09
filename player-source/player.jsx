import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import yaml from "js-yaml";

// ============================================================
// PLAYER STATE
// MOD holds the module currently being played (built from its
// YAML file). CONFIG holds the site-wide settings in config.yaml.
// ============================================================
let MOD = null;
let CONFIG = {};

const REQUIRED_PATHS = () => (MOD && MOD.requiredPaths) || 2;

// Turns **bold** markers into <strong>.
function rich(text) {
  if (!text) return null;
  const parts = String(text).split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : part
  );
}

// Renders text with blank-line paragraph breaks.
function Paras({ text, pStyle, lastStyle }) {
  if (!text) return null;
  const paras = String(text).split(/\n\s*\n/);
  return paras.map((para, i) => (
    <p key={i} style={i === paras.length - 1 && lastStyle ? { ...pStyle, ...lastStyle } : pStyle}>{rich(para)}</p>
  ));
}

// True when the student's device asks for reduced motion.
const prefersReducedMotion = () => {
  try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; }
};

// Visually hidden but read by screen readers.
const srOnly = {
  position: "absolute", width: 1, height: 1, padding: 0, margin: -1,
  overflow: "hidden", clip: "rect(0, 0, 0, 0)", whiteSpace: "nowrap", border: 0,
};

const cfg = (path, fallback) => {
  let v = CONFIG;
  for (const k of path.split(".")) v = v == null ? undefined : v[k];
  return v == null || v === "" ? fallback : v;
};


// ============================================================
// CONSTANTS
// ============================================================
const COLORS = {
  csuGreen: "#1E4D2B",
  csuGreenLight: "#2d7a42",
  csuGreenDeep: "#123118",
  csuGold: "#C8C372",
  csuGoldDeep: "#a89b4e",
  warmBg: "#FAF9F6",
  warmBgDeep: "#f0efe8",
  textPrimary: "#1a1a1a",
  textSecondary: "#4a4a4a",
  textMuted: "#717171",
  trailOpen: "#2d7a42",
  trailCaution: "#8a5a1f",
  trailClosed: "#3a2f2a",
  signBrown: "#6b4a2b",
  signPost: "#4a3520",
  borderLight: "#e8e5df",
};

const trailLabels = {
  open: { label: "Trail Open", color: COLORS.trailOpen, icon: "✓" },
  caution: { label: "Caution: Permit Required", color: COLORS.trailCaution, icon: "⚠" },
  closed: { label: "Trail Closed", color: COLORS.trailClosed, icon: "✕" },
};

const SANS = '"Source Sans 3", "Helvetica Neue", Helvetica, sans-serif';
const SERIF = '"Source Serif 4", Georgia, "Times New Roman", serif';
const MONO = '"SF Mono", "Menlo", "Consolas", monospace';

// ============================================================
// TIME-OF-DAY DETECTION FROM SCENE LABEL
// ============================================================
function getTimeOfDay(scene) {
  if (!scene) return "day";
  const s = scene.toLowerCase();
  if (s.includes("sunday night") || s.includes("the following week")) return "night";
  if (s.includes("monday") && (s.includes("7:") || s.includes("after class") || s.includes("9:") || s.includes("10:"))) return "morning";
  if (s.includes("monday") && (s.includes("2:") || s.includes("3:") || s.includes("week 3"))) return "afternoon";
  if (s.includes("wednesday")) return "lateafternoon";
  if (s.includes("monday") && s.includes("1:")) return "night"; // 1 AM still night
  return "day";
}

// ============================================================
// MOUNTAIN HEADER STRIP - shifts by time of day
// A thin, atmospheric ridgeline that sits above the scene label.
// ============================================================
function MountainStrip({ timeOfDay }) {
  // Sky gradients per time of day
  const skies = {
    night: { top: "#0c1426", bottom: "#1e2d44" },
    morning: { top: "#f4b774", bottom: "#f7d9a8" },
    day: { top: "#7eb7d9", bottom: "#b8d8e8" },
    afternoon: { top: "#6aa5c9", bottom: "#9cc4dc" },
    lateafternoon: { top: "#c98a4a", bottom: "#e0b184" },
  };
  const sky = skies[timeOfDay] || skies.day;

  // Sun/moon
  const showMoon = timeOfDay === "night";
  const showSun = timeOfDay === "morning" || timeOfDay === "lateafternoon";
  const showDaySun = timeOfDay === "day" || timeOfDay === "afternoon";
  const showStars = timeOfDay === "night";

  // Star positions (fixed, minimal)
  const stars = [
    { x: 80, y: 22, r: 0.8 }, { x: 145, y: 14, r: 1 }, { x: 210, y: 28, r: 0.7 },
    { x: 295, y: 18, r: 0.9 }, { x: 380, y: 32, r: 0.8 }, { x: 455, y: 22, r: 1 },
    { x: 530, y: 14, r: 0.7 }, { x: 605, y: 26, r: 0.9 },
  ];

  // Ridge mountain color - darker at night, standard otherwise
  const farRidge = timeOfDay === "night" ? "#1a2638" : "#4a6b5a";
  const nearRidge = timeOfDay === "night" ? "#0c1626" : "#2d4736";

  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 680 100" preserveAspectRatio="none" style={{ display: "block", width: "100%", height: 90 }}>
      {/* Sky gradient */}
      <defs>
        <linearGradient id={`sky-${timeOfDay}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={sky.top} />
          <stop offset="100%" stopColor={sky.bottom} />
        </linearGradient>
        <linearGradient id={`sunglow-${timeOfDay}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff3c4" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#fff3c4" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="680" height="100" fill={`url(#sky-${timeOfDay})`} />

      {/* Sunrise / sunset glow behind ridges */}
      {(timeOfDay === "morning" || timeOfDay === "lateafternoon") && (
        <ellipse cx={timeOfDay === "morning" ? 480 : 180} cy="80" rx="220" ry="55" fill={`url(#sunglow-${timeOfDay})`} />
      )}

      {/* Stars */}
      {showStars && stars.map((s, i) => (
        <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#f0f0f5" opacity="0.85" />
      ))}

      {/* Moon */}
      {showMoon && (
        <>
          <circle cx="560" cy="32" r="13" fill="#f5f1e0" opacity="0.95" />
          <circle cx="565" cy="29" r="11" fill="#1e2d44" opacity="0.5" />
        </>
      )}

      {/* Rising sun */}
      {timeOfDay === "morning" && (
        <circle cx="480" cy="72" r="16" fill="#ffde9e" opacity="0.95" />
      )}

      {/* Setting sun */}
      {timeOfDay === "lateafternoon" && (
        <circle cx="180" cy="68" r="16" fill="#ffc078" opacity="0.95" />
      )}

      {/* Day sun */}
      {showDaySun && (
        <circle cx="580" cy="28" r="11" fill="#fff2b4" opacity="0.9" />
      )}

      {/* Far ridge */}
      <path
        d="M 0,80 L 50,62 L 110,70 L 165,55 L 220,65 L 280,48 L 340,60 L 400,50 L 460,62 L 520,54 L 580,66 L 640,56 L 680,68 L 680,100 L 0,100 Z"
        fill={farRidge}
        opacity="0.75"
      />

      {/* Near ridge */}
      <path
        d="M 0,100 L 0,88 L 40,78 L 95,84 L 145,72 L 200,82 L 260,70 L 325,80 L 385,72 L 445,82 L 510,74 L 570,84 L 630,76 L 680,82 L 680,100 Z"
        fill={nearRidge}
      />
    </svg>
  );
}

// ============================================================
// TRAIL SIGN - national park sign style
// ============================================================
function TrailSign({ trailTag }) {
  if (!trailTag || !trailLabels[trailTag]) return null;
  const info = trailLabels[trailTag];

  // Sign board color per tag
  const boardColor = trailTag === "open" ? "#2d5a3a" : trailTag === "caution" ? "#7a5a2e" : "#2a2320";
  const boardTrim = trailTag === "open" ? "#c8c372" : trailTag === "caution" ? "#d4a84a" : "#8a7060";
  const iconColor = trailTag === "open" ? "#c8c372" : trailTag === "caution" ? "#f5d383" : "#c8a080";

  return (
    <div style={{ display: "inline-block", marginBottom: 16, verticalAlign: "top" }}>
      <svg role="img" aria-label={`Trail sign: ${info.label}`} focusable="false" width="270" height="82" viewBox="0 0 270 82" style={{ display: "block", maxWidth: "100%", height: "auto" }}>
        <title>{`Trail sign: ${info.label}`}</title>
        <g aria-hidden="true">
        {/* Post */}
        <rect x="22" y="58" width="7" height="24" fill={COLORS.signPost} />
        <rect x="241" y="58" width="7" height="24" fill={COLORS.signPost} />
        {/* Board */}
        <rect x="8" y="10" width="254" height="55" rx="3" fill={boardColor} stroke={boardTrim} strokeWidth="2" />
        {/* Inner trim line */}
        <rect x="14" y="16" width="242" height="43" rx="1.5" fill="none" stroke={boardTrim} strokeWidth="0.8" opacity="0.6" />
        {/* Icon badge */}
        <circle cx="38" cy="37.5" r="14" fill={boardTrim} opacity="0.2" stroke={boardTrim} strokeWidth="1.5" />
        <text x="38" y="43" textAnchor="middle" fontSize="17" fontWeight="700" fill={iconColor} fontFamily={SANS}>
          {info.icon}
        </text>
        {/* Label */}
        <text x="62" y="35" fontSize="10" fontWeight="700" fill={boardTrim} fontFamily={SANS} letterSpacing="0.12em">
          NAVIGATE AI
        </text>
        <text x="62" y="50" fontSize="14" fontWeight="700" fill="#ffffff" fontFamily={SANS} letterSpacing="0.02em">
          {info.label.toUpperCase()}
        </text>
        </g>
      </svg>
    </div>
  );
}

// ============================================================
// SMALL TRAIL FORK ICON - appears above "What do you do?"
// ============================================================
function TrailForkIcon({ size = 18, color }) {
  const c = color || COLORS.csuGreen;
  return (
    <svg aria-hidden="true" focusable="false" width={size} height={size} viewBox="0 0 24 24" style={{ display: "inline-block", verticalAlign: "middle" }}>
      <path d="M 12,22 L 12,14 L 5,7 M 12,14 L 19,7" stroke={c} strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="5" cy="7" r="1.8" fill={c} />
      <circle cx="19" cy="7" r="1.8" fill={c} />
      <circle cx="12" cy="22" r="1.2" fill={c} />
    </svg>
  );
}


// ============================================================
// AI CHAT SIMULATION
// Renders a ChatGPT-style dark interface where the user's prompt
// appears first and the response streams in character by character.
// After streaming completes, the narrative text and choices appear.
// ============================================================
function AIChatSimulation({ data, onComplete }) {
  const reduced = useRef(prefersReducedMotion()).current;
  const [streamedText, setStreamedText] = useState(reduced ? data.aiResponse : "");
  const [streaming, setStreaming] = useState(!reduced);
  const [showCursor, setShowCursor] = useState(!reduced);
  const doneRef = useRef(false);
  const responseRef = useRef(null);
  const skipRef = useRef(null);
  const assistant = data.assistantName || "ChatGPT";

  // If the student was on the Skip button when the answer finished, it goes away,
  // so move their focus to the answer instead of losing it.
  const focusResponse = () => {
    setTimeout(() => { if (responseRef.current) responseRef.current.focus({ preventScroll: false }); }, 0);
  };

  useEffect(() => {
    if (reduced) {
      doneRef.current = true;
      if (onComplete) onComplete();
      return;
    }
    const full = data.aiResponse;
    // Vary speed: faster for most chars, slightly slower on sentence breaks
    let i = 0;
    let cancelled = false;

    function tick() {
      if (cancelled || doneRef.current) return;
      if (i >= full.length) {
        doneRef.current = true;
        if (skipRef.current && document.activeElement === skipRef.current) focusResponse();
        setStreaming(false);
        setShowCursor(false);
        if (onComplete) onComplete();
        return;
      }
      const ch = full[i];
      // Slight pause after sentence-ending punctuation
      const isPause = ch === "." || ch === "?" || ch === "!" || ch === "\n";
      const delay = isPause ? 35 : 10 + Math.random() * 8;
      i++;
      setStreamedText(full.slice(0, i));
      setTimeout(tick, delay);
    }
    const startDelay = setTimeout(tick, 700); // brief pause before response begins
    return () => {
      cancelled = true;
      clearTimeout(startDelay);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Blinking cursor during streaming
  useEffect(() => {
    if (!streaming) return;
    const id = setInterval(() => setShowCursor((s) => !s), 530);
    return () => clearInterval(id);
  }, [streaming]);

  const handleSkip = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    focusResponse();
    setStreamedText(data.aiResponse);
    setStreaming(false);
    setShowCursor(false);
    if (onComplete) onComplete();
  };

  return (
    <div style={{
      background: "#212121",
      borderRadius: 12,
      overflow: "hidden",
      border: "1px solid #3a3a3a",
      boxShadow: "0 6px 20px rgba(0,0,0,0.15)",
      marginBottom: 24,
    }}>
      {/* Chat window chrome */}
      <div style={{
        background: "#171717",
        padding: "10px 16px",
        borderBottom: "1px solid #2a2a2a",
        display: "flex",
        alignItems: "center",
        gap: 10,
      }}>
        <div style={{ display: "flex", gap: 6 }}>
          <div style={{ width: 11, height: 11, borderRadius: "50%", background: "#ff5f56" }} />
          <div style={{ width: 11, height: 11, borderRadius: "50%", background: "#ffbd2e" }} />
          <div style={{ width: 11, height: 11, borderRadius: "50%", background: "#27c93f" }} />
        </div>
        <div style={{ color: "#9a9a9a", fontSize: 12, fontFamily: SANS, marginLeft: 6 }}>{data.assistantName || "ChatGPT"}</div>
      </div>

      {/* Messages */}
      <div role="region" aria-label={`Chat with ${assistant}`} tabIndex={0} style={{ padding: "20px 18px", maxHeight: 520, overflowY: "auto" }}>
        {/* User prompt bubble */}
        <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 18 }}>
          <div style={{
            background: "#2f2f2f",
            color: "#ececec",
            padding: "10px 14px",
            borderRadius: 16,
            maxWidth: "85%",
            fontSize: 14,
            lineHeight: 1.5,
            fontFamily: SANS,
            whiteSpace: "pre-wrap",
          }}>
            <span style={srOnly}>You asked: </span>
            {data.userPrompt}
          </div>
        </div>

        {/* Assistant response */}
        <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
          <div style={{
            flexShrink: 0,
            width: 28,
            height: 28,
            borderRadius: "50%",
            background: "#10a37f",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 14,
            color: "white",
            fontWeight: 700,
            fontFamily: SANS,
          }} aria-hidden="true">
            ✦
          </div>
          <div ref={responseRef} tabIndex={-1} aria-busy={streaming} style={{
            color: "#ececec",
            fontSize: 14,
            lineHeight: 1.65,
            fontFamily: SANS,
            whiteSpace: "pre-wrap",
            flex: 1,
            paddingTop: 2,
            outline: "none",
          }}>
            <span style={srOnly}>{assistant} responds: </span>
            {streamedText}
            {streaming && (
              <span style={{
                display: "inline-block",
                width: 8,
                height: 16,
                background: "#ececec",
                marginLeft: 2,
                verticalAlign: "text-bottom",
                opacity: showCursor ? 1 : 0,
              }} aria-hidden="true" />
            )}
          </div>
        </div>

        {/* Skip link during streaming */}
        {streaming && (
          <div style={{ textAlign: "right", marginTop: 16 }}>
            <button ref={skipRef} onClick={handleSkip} style={{
              background: "transparent",
              border: "none",
              color: "#b4b4b4",
              fontSize: 13,
              fontFamily: SANS,
              cursor: "pointer",
              textDecoration: "underline",
              padding: "6px 8px",
              minHeight: 24,
            }}>
              Skip animation
            </button>
          </div>
        )}
      </div>

      {/* Input bar (decorative) */}
      <div style={{
        background: "#171717",
        padding: "12px 16px",
        borderTop: "1px solid #2a2a2a",
        display: "flex",
        alignItems: "center",
        gap: 10,
      }}>
        <div style={{
          flex: 1,
          background: "#2f2f2f",
          border: "1px solid #3a3a3a",
          borderRadius: 20,
          padding: "8px 14px",
          color: "#a3a3a3",
          fontSize: 13,
          fontFamily: SANS,
        }}>
          Message {data.assistantName || "ChatGPT"}...
        </div>
        <div style={{
          width: 32,
          height: 32,
          borderRadius: "50%",
          background: "#4a4a4a",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#9a9a9a",
          fontSize: 14,
        }}>↑</div>
      </div>
    </div>
  );
}


// ============================================================
// TEXT MESSAGE SIMULATION (iMessage-style)
// The friend's messages arrive with typing indicators.
// Reply options appear as bubbles. Tapping one sends it and
// the friend responds before the scene resolves.
// ============================================================
function TextMessageSimulation({ data, onReply }) {
  // Stages: "incoming" (messages arriving) -> "choose" (replies shown)
  // -> "sent" -> "typing" (friend typing) -> "done" (Continue shown)
  const reduced = useRef(prefersReducedMotion()).current;
  const total = (data.incomingMessages || []).length;
  const [shown, setShown] = useState(reduced ? total : 0);
  const [typing, setTyping] = useState(!reduced);
  const [stage, setStage] = useState(reduced ? "choose" : "incoming");
  const [selectedReply, setSelectedReply] = useState(null);
  const continueRef = useRef(null);

  useEffect(() => {
    if (reduced) return;
    const timers = [];
    let t = 600;
    for (let i = 0; i < total; i++) {
      timers.push(setTimeout(() => { setShown(i + 1); setTyping(i + 1 < total); }, t));
      t += 1100;
    }
    timers.push(setTimeout(() => { setTyping(false); setStage("choose"); }, Math.max(t - 600, 700)));
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (stage === "done" && continueRef.current) continueRef.current.focus();
  }, [stage]);

  const handleReplyTap = (reply, idx) => {
    if (stage !== "choose") return;
    setSelectedReply(idx);
    if (reduced) { setStage("done"); return; }
    setStage("sent");
    setTimeout(() => setStage("typing"), 900);
    setTimeout(() => setStage("done"), 2100);
  };

  const handleContinue = () => {
    if (selectedReply === null) return;
    const r = data.replies[selectedReply];
    if (onReply) onReply(r.next);
  };

  const phase = stage === "incoming" ? 1 : stage === "choose" ? 3 : stage === "sent" ? 4 : stage === "typing" ? 5 : 6;

  const incoming = data.incomingMessages || [];
  const replies = data.replies || [];

  return (
    <div style={{
      maxWidth: 360,
      margin: "0 auto 24px",
      background: "#1a1a1a",
      borderRadius: 36,
      padding: "10px 10px 14px",
      boxShadow: "0 8px 24px rgba(0,0,0,0.18), 0 0 0 2px #0a0a0a inset",
    }}>
      {/* Phone notch area */}
      <div style={{
        height: 22,
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        marginBottom: 4,
      }}>
        <div style={{
          width: 90,
          height: 20,
          background: "#0a0a0a",
          borderRadius: 12,
        }} />
      </div>

      {/* Screen */}
      <div style={{
        background: "#000",
        borderRadius: 26,
        overflow: "hidden",
        minHeight: 500,
      }}>
        {/* Message thread header */}
        <div style={{
          background: "#1c1c1e",
          padding: "12px 14px 10px",
          borderBottom: "0.5px solid #333",
          textAlign: "center",
        }}>
          <div style={{
            width: 40,
            height: 40,
            borderRadius: "50%",
            background: "#3a3a3c",
            margin: "0 auto 4px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "white",
            fontSize: 16,
            fontWeight: 600,
            fontFamily: SANS,
          }}>
            {data.contactName.charAt(0)}
          </div>
          <div style={{ color: "white", fontSize: 12, fontFamily: SANS, fontWeight: 500 }}>
            {data.contactName}
          </div>
        </div>

        {/* Messages area */}
        <div role="log" aria-live="polite" aria-label={`Text messages with ${data.contactName}`} style={{ padding: "18px 12px 14px", minHeight: 340 }}>
          {incoming.slice(0, shown).map((m, i) => (
            <IncomingBubble key={i} text={m} />
          ))}
          {stage === "incoming" && typing && <span aria-hidden="true"><TypingIndicator /></span>}

          {/* User's selected reply */}
          {phase >= 4 && selectedReply !== null && (
            <OutgoingBubble text={replies[selectedReply].text} />
          )}

          {/* Friend's typing after user replies */}
          {phase === 5 && <span aria-hidden="true"><TypingIndicator /></span>}

          {/* Friend's response */}
          {phase >= 6 && selectedReply !== null && (
            <IncomingBubble text={replies[selectedReply].response} />
          )}
        </div>

        {/* Reply options */}
        {phase === 3 && (
          <div style={{
            borderTop: "0.5px solid #333",
            padding: "10px 10px 14px",
            background: "#1c1c1e",
          }}>
            <div id="reply-label" style={{
              color: "#a1a1a6",
              fontSize: 11,
              fontFamily: SANS,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              marginBottom: 8,
              textAlign: "center",
            }}>
              Choose a reply
            </div>
            <div role="group" aria-labelledby="reply-label" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {replies.map((r, i) => (
                <button
                  key={i}
                  onClick={() => handleReplyTap(r, i)}
                  style={{
                    background: "#2c2c2e",
                    color: "white",
                    border: "1px solid #3a3a3c",
                    borderRadius: 18,
                    padding: "10px 14px",
                    fontSize: 14,
                    fontFamily: SANS,
                    textAlign: "left",
                    cursor: "pointer",
                    lineHeight: 1.4,
                    transition: "background 0.15s",
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.background = "#3a3a3c"}
                  onMouseLeave={(e) => e.currentTarget.style.background = "#2c2c2e"}
                >
                  {r.text}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Continue button after exchange completes */}
        {phase >= 6 && (
          <div style={{
            borderTop: "0.5px solid #333",
            padding: "12px 14px",
            background: "#1c1c1e",
          }}>
            <button
              ref={continueRef}
              onClick={handleContinue}
              style={{
                width: "100%",
                background: "#0a6fd6",
                color: "white",
                border: "none",
                borderRadius: 18,
                padding: "10px 16px",
                fontSize: 14,
                fontFamily: SANS,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Continue
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function IncomingBubble({ text }) {
  return (
    <div style={{ display: "flex", marginBottom: 6 }}>
      <div style={{
        background: "#3a3a3c",
        color: "white",
        padding: "8px 13px",
        borderRadius: 18,
        maxWidth: "78%",
        fontSize: 14,
        lineHeight: 1.4,
        fontFamily: SANS,
        wordBreak: "break-word",
      }}>
        {text}
      </div>
    </div>
  );
}

function OutgoingBubble({ text }) {
  return (
    <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 6 }}>
      <div style={{
        background: "#0a84ff",
        color: "white",
        padding: "8px 13px",
        borderRadius: 18,
        maxWidth: "78%",
        fontSize: 14,
        lineHeight: 1.4,
        fontFamily: SANS,
        wordBreak: "break-word",
      }}>
        {text}
      </div>
    </div>
  );
}

function TypingIndicator() {
  return (
    <div style={{ display: "flex", marginBottom: 6 }}>
      <div style={{
        background: "#3a3a3c",
        padding: "10px 14px",
        borderRadius: 18,
        display: "flex",
        gap: 4,
        alignItems: "center",
      }}>
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            style={{
              width: 7,
              height: 7,
              borderRadius: "50%",
              background: "#8e8e93",
              animation: `typingBounce 1.2s infinite ease-in-out`,
              animationDelay: `${i * 0.18}s`,
            }}
          />
        ))}
      </div>
      <style>{`
        @keyframes typingBounce {
          0%, 60%, 100% { opacity: 0.35; transform: translateY(0); }
          30% { opacity: 1; transform: translateY(-3px); }
        }
      `}</style>
    </div>
  );
}


// ============================================================
// CANVAS SYLLABUS SIMULATION
// A simplified Canvas-style page. The student clicks to scroll
// to the AI policy section, which highlights when revealed.
// ============================================================
// ============================================================
// CANVAS SYLLABUS SIMULATION
// A simplified Canvas-style syllabus page. The student clicks to
// jump to the AI policy, which highlights. Content comes from the
// module file (screens.canvas_syllabus), and a scene can override it.
// ============================================================
function CanvasSyllabusSimulation({ data = {}, onReveal }) {
  const [revealed, setRevealed] = useState(false);
  const policyRef = useRef(null);
  const sections = data.sections || [];
  const policy = data.policy || [];

  const handleJump = () => {
    setRevealed(true);
    setTimeout(() => {
      if (policyRef.current) {
        policyRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 100);
    if (onReveal) onReveal();
  };

  return (
    <div style={{
      background: "white",
      borderRadius: 10,
      overflow: "hidden",
      border: "1px solid #d0d5db",
      boxShadow: "0 4px 14px rgba(0,0,0,0.08)",
      marginBottom: 24,
    }}>
      <div style={{ background: "#394b58", padding: "10px 16px", display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{
          width: 24, height: 24, borderRadius: 4, background: "#e0242c",
          display: "flex", alignItems: "center", justifyContent: "center",
          color: "white", fontSize: 14, fontWeight: 900, fontFamily: SANS,
        }} aria-hidden="true">C</div>
        <div style={{ color: "white", fontSize: 12, fontFamily: SANS, opacity: 0.9 }}>{data.breadcrumb}</div>
      </div>

      <div style={{ background: "#f5f6f8", padding: "14px 20px", borderBottom: "1px solid #d0d5db" }}>
        <div style={{ fontSize: 12, color: "#56606b", fontFamily: SANS, marginBottom: 2 }}>{data.term}</div>
        <div style={{ fontSize: 18, fontWeight: 700, color: "#2d3b47", fontFamily: SANS }}>{data.title}</div>
      </div>

      <div tabIndex={0} role="region" aria-label="Course syllabus" style={{
        padding: "20px 24px", fontFamily: SANS, color: "#3a4550",
        fontSize: 13.5, lineHeight: 1.6, maxHeight: 360, overflowY: "auto",
      }}>
        {sections.map((s, i) => (
          <div key={i} style={{ marginBottom: 14, color: "#5b6570" }}>
            <div style={{ fontWeight: 700, color: "#4a5560", marginBottom: 4, fontSize: 14 }}>{s.heading}</div>
            <p style={{ margin: 0 }}>{s.text}</p>
          </div>
        ))}

        {!revealed && (
          <div style={{
            margin: "18px 0", padding: "12px 14px", background: "#fff7ec",
            borderLeft: "3px solid #d4a84a", borderRadius: "0 6px 6px 0",
          }}>
            <div style={{ fontSize: 13, color: "#56606b", marginBottom: 6 }}>{data.prompt || "Looking for the AI policy?"}</div>
            <button
              onClick={handleJump}
              style={{
                background: "#0374b5", color: "white", border: "none", padding: "8px 14px", minHeight: 32,
                borderRadius: 4, fontSize: 13, fontFamily: SANS, fontWeight: 600, cursor: "pointer",
              }}
            >
              {data.button || "Jump to Academic Integrity section →"}
            </button>
          </div>
        )}

        <div
          ref={policyRef}
          style={{
            padding: revealed ? "16px 18px" : "14px 16px",
            background: revealed ? "#fffbe5" : "white",
            border: revealed ? "2px solid #d4a84a" : "1px solid #e0e4e9",
            borderRadius: 6,
            transition: "all 0.5s ease",
            boxShadow: revealed ? "0 2px 10px rgba(212,168,74,0.25)" : "none",
          }}
        >
          <div style={{ fontWeight: 700, color: "#2d3b47", marginBottom: 8, fontSize: 14, display: "flex", alignItems: "center", gap: 8 }}>
            {data.policyHeading}
            {revealed && (
              <span style={{
                background: "#d4a84a", color: "#2b2100", fontSize: 11, padding: "2px 7px",
                borderRadius: 10, fontWeight: 700, letterSpacing: "0.04em",
              }}>
                RELEVANT
              </span>
            )}
          </div>
          {policy.map((p, i) => (
            <p key={i} style={{
              margin: i === policy.length - 1 ? 0 : "0 0 10px",
              fontWeight: revealed && p.highlight ? 700 : 400,
              color: revealed && p.highlight ? "#2d3b47" : "inherit",
            }}>
              {p.text}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// GRADED RETURN SIMULATION
// A returned paper with a grade stamp, a faded preview of the
// report, and a handwritten-style instructor comment.
// ============================================================
function GradedReturnSimulation({ data }) {
  const preview = data.preview || [];
  return (
    <div style={{ marginBottom: 24 }}>
      <div style={{
        background: "white", borderRadius: 6, border: "1px solid #d6dbe2",
        boxShadow: "0 6px 20px rgba(0,0,0,0.1)", overflow: "hidden", position: "relative",
      }}>
        <div style={{ background: "#fafaf6", padding: "20px 28px 16px", borderBottom: "1px solid #e8e5df", position: "relative" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10, gap: 12 }}>
            <div>
              <div style={{ fontSize: 11, color: "#6b6658", fontFamily: SANS, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 4 }}>
                {data.courseLabel}
              </div>
              <div style={{ fontSize: 15, fontWeight: 700, color: "#2a2a2a", fontFamily: SERIF }}>
                {data.studentName || "Lab Report"}
              </div>
            </div>
            <div style={{
              flexShrink: 0, border: `2.5px solid ${COLORS.csuGreen}`, borderRadius: "50%",
              width: 58, height: 58, display: "flex", alignItems: "center", justifyContent: "center",
              color: COLORS.csuGreen, fontSize: 24, fontWeight: 900, fontFamily: SERIF,
              transform: "rotate(-6deg)", background: "rgba(255,255,255,0.5)",
            }} aria-label={`Grade: ${data.grade}`}>
              {data.grade}
            </div>
          </div>
        </div>

        {preview.length > 0 && (
          <div style={{ padding: "20px 28px", background: "white", color: "#6a6a6a", fontFamily: SERIF, fontSize: 13, lineHeight: 1.7 }}>
            {preview.map((s, i) => (
              <React.Fragment key={i}>
                <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8, color: "#4a4a4a" }}>{s.heading}</div>
                <p style={{ margin: i === preview.length - 1 ? 0 : "0 0 12px" }}>{s.text}</p>
              </React.Fragment>
            ))}
          </div>
        )}

        <div style={{ padding: "18px 28px 22px", background: "linear-gradient(180deg, #fefcf5 0%, #faf7ec 100%)", borderTop: "2px dashed #c8c372" }}>
          <div style={{ fontSize: 10, color: COLORS.csuGreen, fontFamily: SANS, letterSpacing: "0.1em", textTransform: "uppercase", fontWeight: 700, marginBottom: 8 }}>
            Instructor Comment
          </div>
          <div style={{ fontFamily: '"Caveat", "Patrick Hand", "Bradley Hand", cursive', fontSize: 18, lineHeight: 1.45, color: "#1a3a5a", whiteSpace: "pre-wrap" }}>
            {data.instructorComment}
          </div>
        </div>
      </div>
    </div>
  );
}


// ============================================================
// EMAIL INBOX SIMULATION
// Shows an inbox-style panel with one (or two) emails: the sent
// email from the student (optional) and the incoming email.
// For formal conduct notifications, uses a weightier styling.
// ============================================================
function EmailInboxSimulation({ data }) {
  const [openEmail, setOpenEmail] = useState("incoming"); // default to incoming open
  const hasSent = !!data.sentEmail;
  const isFormal = !!data.formal;

  const incoming = data.email;

  return (
    <div style={{
      background: "white",
      borderRadius: 10,
      border: "1px solid #d6dbe2",
      overflow: "hidden",
      marginBottom: 24,
      boxShadow: "0 4px 14px rgba(0,0,0,0.06)",
    }}>
      {/* Inbox top bar */}
      <div style={{
        background: isFormal ? "#2a2a2a" : "#2d4736",
        padding: "10px 16px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{
            width: 22,
            height: 18,
            border: "1.5px solid white",
            borderRadius: 2,
            position: "relative",
          }}>
            <div style={{
              position: "absolute",
              top: 3,
              left: 1,
              right: 1,
              height: 1.5,
              background: "white",
              transform: "rotate(7deg)",
              transformOrigin: "left",
            }} />
          </div>
          <div style={{ color: "white", fontSize: 13, fontFamily: SANS, fontWeight: 600 }}>
            {isFormal ? "CSU Student Email" : "Inbox"}
          </div>
        </div>
        <div style={{ color: "rgba(255,255,255,0.7)", fontSize: 11, fontFamily: SANS }}>
          {incoming.time}
        </div>
      </div>

      {/* Tabs if sent email present */}
      {hasSent && (
        <div style={{
          display: "flex",
          borderBottom: "1px solid #d6dbe2",
          background: "#f5f6f8",
        }}>
          <button
            onClick={() => setOpenEmail("sent")}
            style={{
              flex: 1,
              padding: "10px 12px",
              background: openEmail === "sent" ? "white" : "transparent",
              border: "none",
              borderBottom: openEmail === "sent" ? `3px solid ${COLORS.csuGreen}` : "3px solid transparent",
              fontSize: 12,
              fontFamily: SANS,
              fontWeight: 600,
              color: openEmail === "sent" ? COLORS.csuGreen : "#5b6570",
              cursor: "pointer",
            }}
          >
            Sent
          </button>
          <button
            onClick={() => setOpenEmail("incoming")}
            style={{
              flex: 1,
              padding: "10px 12px",
              background: openEmail === "incoming" ? "white" : "transparent",
              border: "none",
              borderBottom: openEmail === "incoming" ? `3px solid ${COLORS.csuGreen}` : "3px solid transparent",
              fontSize: 12,
              fontFamily: SANS,
              fontWeight: 600,
              color: openEmail === "incoming" ? COLORS.csuGreen : "#5b6570",
              cursor: "pointer",
            }}
          >
            Inbox {openEmail === "incoming" && "·"}
            {openEmail === "incoming" && (
              <span style={{
                display: "inline-block",
                marginLeft: 4,
                background: "#e0242c",
                color: "white",
                borderRadius: 8,
                padding: "0 6px",
                fontSize: 10,
                fontWeight: 700,
              }}>1</span>
            )}
          </button>
        </div>
      )}

      {/* Email display */}
      {openEmail === "incoming" && (
        <EmailBody email={incoming} formal={isFormal} direction="received" />
      )}
      {openEmail === "sent" && data.sentEmail && (
        <EmailBody email={data.sentEmail} formal={false} direction="sent" />
      )}
    </div>
  );
}

function EmailBody({ email, formal, direction }) {
  const addressLabel = direction === "sent" ? "To" : "From";
  const addressName = direction === "sent" ? email.to : email.from;
  const addressEmail = direction === "sent" ? email.toAddress : email.fromAddress;

  return (
    <div style={{ padding: "18px 20px", fontFamily: SANS }}>
      {formal && (
        <div style={{
          display: "inline-block",
          background: "#f4e8e8",
          color: "#7a2020",
          padding: "4px 10px",
          borderRadius: 4,
          fontSize: 10,
          fontWeight: 700,
          letterSpacing: "0.1em",
          textTransform: "uppercase",
          marginBottom: 12,
          border: "1px solid #d4b0b0",
        }}>
          Official Notification
        </div>
      )}
      <div style={{
        fontSize: formal ? 15 : 16,
        fontWeight: 700,
        color: "#1a2a36",
        marginBottom: 12,
        lineHeight: 1.4,
      }}>
        {email.subject}
      </div>
      <div style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        paddingBottom: 12,
        marginBottom: 14,
        borderBottom: "1px solid #e6e9ed",
      }}>
        <div style={{
          width: 36,
          height: 36,
          borderRadius: "50%",
          background: formal ? "#5a3a3a" : COLORS.csuGreen,
          color: "white",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 14,
          fontWeight: 700,
          flexShrink: 0,
        }}>
          {addressName.split(" ").map((n) => n.charAt(0)).join("").slice(0, 2).toUpperCase()}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: "#1a2a36" }}>
            {addressLabel}: {addressName}
          </div>
          <div style={{ fontSize: 11, color: "#5b6570" }}>
            {addressEmail}
          </div>
        </div>
        <div style={{ fontSize: 11, color: "#5b6570", flexShrink: 0 }}>
          {email.time}
        </div>
      </div>
      <div style={{
        fontSize: 14,
        lineHeight: 1.65,
        color: "#2a3540",
        whiteSpace: "pre-wrap",
      }}>
        {email.body}
      </div>
    </div>
  );
}

// ============================================================
// GRADED REPORT RETURN SIMULATION
// Shows a simulated returned lab report with grade and a
// handwritten-style instructor comment.
// ============================================================
// ============================================================
// SHARED LAYOUT
// ============================================================
function Header({ completedCount, onTrailMap, showTrailMapBtn, progress, sticky = true }) {
  return (
    <header style={{
      background: COLORS.csuGreen,
      padding: "20px 24px",
      color: "white",
      position: sticky ? "sticky" : "static",
      top: 0,
      zIndex: 100,
      boxShadow: "0 2px 12px rgba(0,0,0,0.15)",
    }}>
      <div style={{ maxWidth: 680, margin: "0 auto", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 11, letterSpacing: "0.12em", textTransform: "uppercase", opacity: 0.8, fontFamily: SANS, marginBottom: 3 }}>
            {cfg("programLabel", "CSU Academic Integrity Program")}
          </div>
          <div style={{ fontSize: 19, fontWeight: 700, letterSpacing: "-0.01em" }}>
            {MOD ? MOD.title : cfg("siteTitle", "Learning Modules")}
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexShrink: 0 }}>
          {completedCount > 0 && (
            <div style={{ background: COLORS.csuGold, color: COLORS.csuGreen, padding: "4px 10px", borderRadius: 12, fontSize: 11, fontWeight: 700, fontFamily: SANS, whiteSpace: "nowrap" }}>
              {completedCount} done
            </div>
          )}
          {showTrailMapBtn && (
            <button
              onClick={onTrailMap}
              style={{
                background: "rgba(255,255,255,0.15)",
                border: "1px solid rgba(255,255,255,0.3)",
                color: "white",
                padding: "7px 14px",
                borderRadius: 6,
                cursor: "pointer",
                fontSize: 12,
                fontFamily: SANS,
                fontWeight: 600,
                whiteSpace: "nowrap",
              }}
              onMouseEnter={(e) => (e.target.style.background = "rgba(255,255,255,0.25)")}
              onMouseLeave={(e) => (e.target.style.background = "rgba(255,255,255,0.15)")}
            >
              Trail Map
            </button>
          )}
        </div>
      </div>
      {progress !== undefined && (
        <div style={{ maxWidth: 680, margin: "12px auto 0", height: 3, background: "rgba(255,255,255,0.2)", borderRadius: 2 }} role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100} aria-label="Progress through this path">
          <div style={{ height: "100%", width: `${progress}%`, background: COLORS.csuGold, borderRadius: 2, transition: "width 0.6s ease" }} />
        </div>
      )}
    </header>
  );
}

function Footer() {
  const help = cfg("helpEmail", "");
  return (
    <footer style={{
      textAlign: "center",
      padding: "20px",
      fontSize: 12,
      color: COLORS.textMuted,
      fontFamily: SANS,
      borderTop: `1px solid ${COLORS.borderLight}`,
      background: COLORS.warmBg,
      lineHeight: 1.6,
    }}>
      {cfg("footer", "Colorado State University · Academic Integrity Program · TILT")}
      {help && (
        <div>
          Questions or trouble with this module? <a href={`mailto:${help}`} style={{ color: COLORS.csuGreen }}>{help}</a>
        </div>
      )}
    </footer>
  );
}

function PageWrapper({ children }) {
  return (
    <div style={{
      minHeight: "100vh",
      background: `linear-gradient(180deg, ${COLORS.warmBg} 0%, ${COLORS.warmBgDeep} 100%)`,
      fontFamily: SERIF,
      color: COLORS.textPrimary,
    }}>
      <main>{children}</main>
    </div>
  );
}

const trailDescriptions = () => ({
  open: cfg("trailMap.open", "Use AI to learn and explore concepts. Always okay."),
  caution: cfg("trailMap.caution", "Check with your instructor before using AI on graded work. Every course is different."),
  closed: cfg("trailMap.closed", "Submitting AI-generated work as your own or hiding your AI use. Always academic misconduct."),
});

// The three trail signs, styled like the Trail Map pop-up.
function TrailSignList() {
  const descriptions = trailDescriptions();
  return (
    <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
      {Object.entries(trailLabels).map(([key, info]) => (
        <li
          key={key}
          style={{
            display: "flex", gap: 12, marginBottom: 12, padding: "14px 16px",
            background: key === "open" ? "#f0f8f2" : key === "caution" ? "#fdf8ec" : "#f5f1ec",
            borderRadius: 8, borderLeft: `4px solid ${info.color}`,
          }}
        >
          <span style={{ fontSize: 18, flexShrink: 0 }} aria-hidden="true">{info.icon}</span>
          <div>
            <div style={{ fontWeight: 700, color: info.color, fontSize: 14, marginBottom: 4, fontFamily: SANS }}>{info.label}</div>
            <div style={{ fontSize: 13, color: COLORS.textSecondary, lineHeight: 1.5, fontFamily: SANS }}>{descriptions[key]}</div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function GuideLink({ style }) {
  const url = cfg("guideLink.url", "");
  if (!url) return null;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" style={style}>
      {cfg("guideLink.text", "View the full NavigateAI guide →")}
    </a>
  );
}

// ============================================================
// TRAIL MAP OVERLAY
// Text comes from config.yaml (trailMap) so every module shares
// the same framework.
// ============================================================
function TrailMapOverlay({ onClose }) {
  const closeRef = useRef(null);
  useEffect(() => {
    if (closeRef.current) closeRef.current.focus();
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div
      style={{
        position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
        background: "rgba(0,0,0,0.5)", zIndex: 200,
        display: "flex", alignItems: "center", justifyContent: "center", padding: 20,
      }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="trailmap-title"
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "white", borderRadius: 12, padding: "32px 28px", maxWidth: 480, width: "100%",
          maxHeight: "80vh", overflow: "auto", boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
        }}
      >
        <h3 id="trailmap-title" style={{ margin: "0 0 8px", fontSize: 20, color: COLORS.csuGreen }}>The Trail Map</h3>
        <p style={{ fontSize: 14, color: COLORS.textSecondary, margin: "0 0 20px", fontFamily: SANS, lineHeight: 1.5 }}>
          {cfg("trailMap.intro", "CSU's framework for navigating AI has two core principles: know your instructor's expectations, and be transparent about how you use AI.")}
        </p>
        <TrailSignList />
        <GuideLink style={{ display: "block", textAlign: "center", color: COLORS.csuGreen, fontSize: 13, marginTop: 8, fontFamily: SANS }} />
        <button
          ref={closeRef}
          onClick={onClose}
          style={{
            display: "block", width: "100%", marginTop: 20, padding: "12px",
            background: COLORS.csuGreen, color: "white", border: "none", borderRadius: 8,
            fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: SANS,
          }}
        >
          Close
        </button>
      </div>
    </div>
  );
}


// ============================================================
// LANDING PAGE LANDSCAPE SVG
// Full Colorado-style mountain scene with switchback trail.
// ============================================================
function LandingMountainScene() {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 680 280" preserveAspectRatio="xMidYMid slice" style={{ display: "block", width: "100%", height: 260 }}>
      <defs>
        <linearGradient id="landingSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#a8cfe6" />
          <stop offset="60%" stopColor="#d8e8f0" />
          <stop offset="100%" stopColor="#f0e8d0" />
        </linearGradient>
        <linearGradient id="farMtn" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8aa4b0" />
          <stop offset="100%" stopColor="#6a8590" />
        </linearGradient>
        <linearGradient id="midMtn" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4a6b5a" />
          <stop offset="100%" stopColor="#2d4736" />
        </linearGradient>
        <linearGradient id="nearMtn" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2d4736" />
          <stop offset="100%" stopColor="#1a2d20" />
        </linearGradient>
        <linearGradient id="ground" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7a8a5a" />
          <stop offset="100%" stopColor="#5a6a42" />
        </linearGradient>
      </defs>

      {/* Sky */}
      <rect width="680" height="280" fill="url(#landingSky)" />

      {/* Sun */}
      <circle cx="540" cy="80" r="26" fill="#fff2b4" opacity="0.9" />
      <circle cx="540" cy="80" r="38" fill="#fff2b4" opacity="0.25" />

      {/* Far mountains (snow capped) */}
      <path
        d="M 0,180 L 40,140 L 80,160 L 130,115 L 180,150 L 220,125 L 280,155 L 330,110 L 380,145 L 430,130 L 490,160 L 540,135 L 600,155 L 680,140 L 680,280 L 0,280 Z"
        fill="url(#farMtn)"
      />
      {/* Snow caps */}
      <path
        d="M 110,125 L 130,115 L 150,130 L 145,140 Z M 320,120 L 330,110 L 345,125 L 335,132 Z M 420,135 L 430,130 L 445,140 Z"
        fill="#f5f5ed"
        opacity="0.85"
      />

      {/* Mid mountains */}
      <path
        d="M 0,220 L 60,180 L 110,200 L 165,160 L 220,195 L 270,170 L 330,200 L 390,165 L 450,195 L 510,175 L 570,200 L 630,185 L 680,195 L 680,280 L 0,280 Z"
        fill="url(#midMtn)"
      />
      {/* Mid-mountain tree line texture */}
      <g opacity="0.35">
        {[80, 140, 220, 290, 370, 440, 520, 600].map((x, i) => (
          <polygon key={i} points={`${x},${195 + (i % 3) * 3} ${x - 3},${200 + (i % 3) * 3} ${x + 3},${200 + (i % 3) * 3}`} fill="#1a2d20" />
        ))}
      </g>

      {/* Near ridgeline with trail */}
      <path
        d="M 0,280 L 0,245 L 80,225 L 140,240 L 210,215 L 280,235 L 360,220 L 430,240 L 510,225 L 580,245 L 680,235 L 680,280 Z"
        fill="url(#nearMtn)"
      />

      {/* Foreground slope (where the trail is) */}
      <path
        d="M 0,280 L 0,260 Q 340,240 680,255 L 680,280 Z"
        fill="url(#ground)"
      />

      {/* Switchback trail - dashed path ending at the first ridge */}
      <path
        d="M 40,278 Q 120,272 180,264 Q 240,258 200,250 Q 160,244 220,238 Q 280,232 330,230 Q 380,228 360,222 Q 340,218 390,214 L 430,212"
        stroke="#d4c894"
        strokeWidth="2.5"
        fill="none"
        strokeDasharray="6 4"
        strokeLinecap="round"
      />
      {/* Trail destination marker (on first ridge) */}
      <circle cx="430" cy="212" r="5" fill={COLORS.csuGold} stroke={COLORS.csuGreen} strokeWidth="2" />
      <circle cx="430" cy="212" r="2" fill={COLORS.csuGreen} />

      {/* A few small pine trees along the foreground */}
      {[60, 110, 260, 480, 560, 640].map((x, i) => {
        const y = 260 + (i % 2) * 4;
        return (
          <g key={i}>
            <rect x={x - 1} y={y + 8} width="2" height="6" fill="#3a2a1a" />
            <polygon points={`${x - 7},${y + 10} ${x},${y - 4} ${x + 7},${y + 10}`} fill="#1a3020" />
            <polygon points={`${x - 6},${y + 6} ${x},${y - 2} ${x + 6},${y + 6}`} fill="#244028" />
          </g>
        );
      })}
    </svg>
  );
}

// ============================================================
// WRAP-UP PANORAMIC RIDGELINE SVG
// A panoramic view "you've reached the vantage point" feeling.
// ============================================================
function WrapUpPanorama() {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 680 140" preserveAspectRatio="xMidYMid slice" style={{ display: "block", width: "100%", height: 130 }}>
      <defs>
        <linearGradient id="vantageSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e8dcb4" />
          <stop offset="50%" stopColor="#d4c4a0" />
          <stop offset="100%" stopColor="#b8c8d0" />
        </linearGradient>
        <linearGradient id="vantageFar" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9ab0b8" />
          <stop offset="100%" stopColor="#7a8f98" />
        </linearGradient>
        <linearGradient id="vantageMid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6a8278" />
          <stop offset="100%" stopColor="#4a6356" />
        </linearGradient>
      </defs>

      {/* Wide open sky */}
      <rect width="680" height="140" fill="url(#vantageSky)" />

      {/* Distant sun/haze */}
      <circle cx="480" cy="55" r="22" fill="#fff2c4" opacity="0.6" />

      {/* Far ridgeline - very distant, faded */}
      <path
        d="M 0,105 L 50,88 L 110,95 L 170,78 L 230,90 L 295,75 L 360,88 L 420,72 L 490,86 L 550,76 L 620,90 L 680,80 L 680,140 L 0,140 Z"
        fill="url(#vantageFar)"
        opacity="0.7"
      />

      {/* Mid ridgeline */}
      <path
        d="M 0,140 L 0,120 L 70,105 L 140,115 L 210,100 L 280,112 L 355,98 L 425,110 L 495,102 L 570,114 L 640,106 L 680,112 L 680,140 Z"
        fill="url(#vantageMid)"
      />

      {/* Foreground - you're standing here */}
      <path d="M 0,140 L 0,130 Q 340,124 680,132 L 680,140 Z" fill="#3a4a2e" />

      {/* A small trail marker post in the foreground (you've arrived) */}
      <g>
        <rect x="86" y="124" width="2.5" height="10" fill="#5a4530" />
        <rect x="80" y="120" width="16" height="6" fill={COLORS.csuGold} rx="1" />
      </g>
    </svg>
  );
}

// ============================================================
// SCENARIO RENDERER
// Renders the current scenario node. If the node has a
// "simulation" field, it renders the appropriate simulated
// interface first, followed by the narrative transition text
// and choices.
// ============================================================
function ScenarioRenderer({
  node,
  choiceMade,
  onChoice,
  showReflection,
  onRevealReflection,
  onFinishRun,
  completedRunsCount,
  showSyllabus,
  onToggleSyllabus,
  fadeIn,
  contentRef,
  onTrailMap,
  progress,
}) {
  const isEnding = node.ending;
  const trailInfo = node.trailTag ? trailLabels[node.trailTag] : null;
  const timeOfDay = node.timeOfDay || getTimeOfDay(node.scene);
  const hasSimulation = !!node.simulation;
  const sim = node.simulationData || {};

  // For simulations, we gate the display of choices until the
  // simulation has "resolved" (streamed, selected, etc.).
  // The simulations that self-resolve into choices without user
  // interaction (ai_chat, canvas_syllabus, email_inbox, graded_return):
  // we show a "Continue" gate or just reveal the transition text
  // and then the choices.
  const [simAdvanced, setSimAdvanced] = useState(false);
  const sceneHeadingRef = useRef(null);
  const reflectionRef = useRef(null);

  // Move keyboard and screen-reader focus to the new scene's heading.
  useEffect(() => {
    if (sceneHeadingRef.current) sceneHeadingRef.current.focus({ preventScroll: true });
  }, [node.id]);

  // When the reflection opens, move focus to it (the button that opened it goes away).
  useEffect(() => {
    if (showReflection && reflectionRef.current) reflectionRef.current.focus({ preventScroll: true });
  }, [showReflection]);

  useEffect(() => {
    setSimAdvanced(false);
  }, [node.id]);

  // Text message simulation handles its own choice routing.
  // All other simulations: show simulation, then reveal narrative + choices.
  const isTextSim = node.simulation === "text_message";

  return (
    <PageWrapper>
      <Header
        completedCount={completedRunsCount}
        onTrailMap={onTrailMap}
        showTrailMapBtn
        progress={progress}
      />

      {/* Mountain strip */}
      <div style={{ maxWidth: 680, margin: "0 auto", overflow: "hidden" }}>
        <MountainStrip timeOfDay={timeOfDay} />
      </div>

      <div
        ref={contentRef}
        style={{
          maxWidth: 680,
          margin: "0 auto",
          padding: "28px 20px 60px",
          opacity: fadeIn ? 1 : 0,
          transform: fadeIn ? "translateY(0)" : "translateY(12px)",
          transition: "opacity 0.4s ease, transform 0.4s ease",
        }}
      >
        {/* Scene label (the page's main heading, focused on each new scene) */}
        <h1 ref={sceneHeadingRef} tabIndex={-1} style={{
          fontSize: 12,
          fontWeight: 700,
          letterSpacing: "0.1em",
          textTransform: "uppercase",
          color: COLORS.csuGreen,
          margin: "0 0 12px",
          fontFamily: SANS,
          outline: "none",
        }}>
          {node.scene || "Scene"}{node.ending ? <span style={srOnly}> (ending)</span> : null}
        </h1>

        {/* Context note callout - neutral scene-setting, shown when present */}
        {node.contextNote && (
          <div style={{
            padding: "16px 20px",
            background: "#f0f4f8",
            borderLeft: `4px solid ${COLORS.csuGreen}`,
            borderRadius: "0 8px 8px 0",
            marginBottom: 20,
            fontSize: 14,
            lineHeight: 1.65,
            color: COLORS.textSecondary,
            fontFamily: SANS,
          }}>
            {node.contextNote}
          </div>
        )}

        {/* Course AI Statement - collapsible */}
        {MOD.courseStatement && (<div style={{ marginBottom: 16 }}>
          <button
            onClick={onToggleSyllabus}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "8px 14px",
              background: "white",
              border: `1.5px solid ${COLORS.borderLight}`,
              borderRadius: 8,
              fontSize: 13,
              fontWeight: 600,
              color: COLORS.csuGreen,
              cursor: "pointer",
              fontFamily: SANS,
              transition: "all 0.2s",
            }}
            onMouseEnter={(e) => {
              e.target.style.borderColor = COLORS.csuGreen;
              e.target.style.background = "#f8faf8";
            }}
            onMouseLeave={(e) => {
              e.target.style.borderColor = COLORS.borderLight;
              e.target.style.background = "white";
            }}
          >
            <span style={{
              fontSize: 10,
              transition: "transform 0.2s",
              transform: showSyllabus ? "rotate(90deg)" : "rotate(0deg)",
              display: "inline-block",
            }}>&#9654;</span>
            {MOD.courseStatement.button}
          </button>
          {showSyllabus && (
            <div style={{
              marginTop: 8,
              padding: "16px 20px",
              background: "white",
              border: `1px solid ${COLORS.borderLight}`,
              borderRadius: "0 8px 8px 8px",
              fontSize: 14,
              lineHeight: 1.65,
              color: COLORS.textSecondary,
              fontFamily: SANS,
              boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
            }}>
              <div style={{
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: COLORS.csuGreen,
                marginBottom: 8,
              }}>
                {MOD.courseStatement.heading}
              </div>
              <Paras text={MOD.courseStatement.text} pStyle={{ margin: "0 0 10px" }} lastStyle={{ margin: 0 }} />
            </div>
          )}
        </div>)}

        {/* Trail sign (national park style) */}
        {trailInfo && <TrailSign trailTag={node.trailTag} />}

        {/* Trail note */}
        {node.trailNote && (
          <div style={{
            padding: "14px 18px",
            borderLeft: `3px solid ${trailInfo?.color || COLORS.textMuted}`,
            borderRadius: "0 8px 8px 0",
            marginBottom: 20,
            fontSize: 14,
            lineHeight: 1.6,
            color: COLORS.textSecondary,
            fontFamily: SANS,
            background: trailInfo?.color === COLORS.trailOpen ? "#f0f8f2" : trailInfo?.color === COLORS.trailCaution ? "#fdf8ec" : "#f5f1ec",
          }}>
            {node.trailNote}
          </div>
        )}

        {/* ==================== SIMULATION RENDERING ==================== */}

        {/* AI Chat */}
        {node.simulation === "ai_chat" && (
          <>
            <AIChatSimulation data={sim} onComplete={() => setSimAdvanced(true)} />
            {/* Transition text after stream completes */}
            {simAdvanced && sim.transitionText && (
              <div style={{
                fontSize: 17,
                lineHeight: 1.75,
                color: COLORS.textPrimary,
                marginBottom: 28,
                animation: "fadeInUp 0.5s ease both",
              }}>
                {sim.transitionText.split("\n\n").map((para, i) => (
                  <p key={i} style={{ margin: "0 0 16px" }}>{para}</p>
                ))}
              </div>
            )}
          </>
        )}

        {/* Text message simulation handles its own flow */}
        {node.simulation === "text_message" && (
          <>
            {sim.setupText && (
              <div style={{ fontSize: 17, lineHeight: 1.75, color: COLORS.textPrimary, marginBottom: 22 }}>
                {sim.setupText.split("\n\n").map((para, i) => (
                  <p key={i} style={{ margin: "0 0 16px" }}>{para}</p>
                ))}
              </div>
            )}
            <TextMessageSimulation data={sim} onReply={(next) => onChoice(next)} />
          </>
        )}

        {/* Canvas syllabus */}
        {node.simulation === "canvas_syllabus" && (
          <>
            {sim.setupText && (
              <div style={{ fontSize: 17, lineHeight: 1.75, color: COLORS.textPrimary, marginBottom: 18 }}>
                {sim.setupText.split("\n\n").map((para, i) => (
                  <p key={i} style={{ margin: "0 0 16px" }}>{para}</p>
                ))}
              </div>
            )}
            <CanvasSyllabusSimulation data={sim} onReveal={() => setSimAdvanced(true)} />
            {simAdvanced && sim.transitionText && (
              <div style={{
                fontSize: 17,
                lineHeight: 1.75,
                color: COLORS.textPrimary,
                marginBottom: 28,
                animation: "fadeInUp 0.5s ease both",
              }}>
                {sim.transitionText.split("\n\n").map((para, i) => (
                  <p key={i} style={{ margin: "0 0 16px" }}>{para}</p>
                ))}
              </div>
            )}
          </>
        )}

        {/* Email inbox */}
        {node.simulation === "email_inbox" && (
          <>
            {sim.setupText && (
              <div style={{ fontSize: 17, lineHeight: 1.75, color: COLORS.textPrimary, marginBottom: 18 }}>
                {sim.setupText.split("\n\n").map((para, i) => (
                  <p key={i} style={{ margin: "0 0 16px" }}>{para}</p>
                ))}
              </div>
            )}
            <EmailInboxSimulation data={sim} />
            {sim.transitionText && (
              <div style={{ fontSize: 17, lineHeight: 1.75, color: COLORS.textPrimary, marginBottom: 28 }}>
                {sim.transitionText.split("\n\n").map((para, i) => (
                  <p key={i} style={{ margin: "0 0 16px" }}>{para}</p>
                ))}
              </div>
            )}
          </>
        )}

        {/* Graded report return */}
        {node.simulation === "graded_return" && (
          <>
            {sim.setupText && (
              <div style={{ fontSize: 17, lineHeight: 1.75, color: COLORS.textPrimary, marginBottom: 18 }}>
                {sim.setupText.split("\n\n").map((para, i) => (
                  <p key={i} style={{ margin: "0 0 16px" }}>{para}</p>
                ))}
              </div>
            )}
            <GradedReturnSimulation data={sim} />
            {sim.closingText && (
              <div style={{ fontSize: 17, lineHeight: 1.75, color: COLORS.textPrimary, marginBottom: 28 }}>
                {sim.closingText.split("\n\n").map((para, i) => (
                  <p key={i} style={{ margin: "0 0 16px" }}>{para}</p>
                ))}
              </div>
            )}
          </>
        )}

        {/* No simulation: fall back to plain narrative text */}
        {!hasSimulation && (
          <div style={{ fontSize: 17, lineHeight: 1.75, color: COLORS.textPrimary, marginBottom: 28 }}>
            {node.text.split("\n\n").map((para, i) => (
              <p key={i} style={{ margin: "0 0 16px" }}>{para}</p>
            ))}
          </div>
        )}

        {/* ==================== ENDING REFLECTION / CHOICES ==================== */}

        {isEnding && !showReflection && (
          <button
            onClick={onRevealReflection}
            style={{
              display: "block",
              width: "100%",
              padding: "16px 24px",
              background: COLORS.csuGreen,
              color: "white",
              border: "none",
              borderRadius: 10,
              fontSize: 15,
              fontWeight: 600,
              cursor: "pointer",
              fontFamily: SANS,
              marginBottom: 24,
            }}
            onMouseEnter={(e) => (e.target.style.background = COLORS.csuGreenLight)}
            onMouseLeave={(e) => (e.target.style.background = COLORS.csuGreen)}
          >
            What can you take from this?
          </button>
        )}

        {isEnding && showReflection && node.reflection && (
          <div style={{
            padding: "24px",
            background: "white",
            borderRadius: 10,
            border: `1px solid ${COLORS.borderLight}`,
            marginBottom: 24,
            boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
          }}>
            <h2 ref={reflectionRef} tabIndex={-1} style={{
              fontSize: 12,
              fontWeight: 700,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: COLORS.csuGreen,
              margin: "0 0 12px",
              fontFamily: SANS,
              outline: "none",
            }}>
              Reflection
            </h2>
            <div style={{ fontSize: 15, lineHeight: 1.75, color: COLORS.textSecondary }}>
              {node.reflection.split("\n\n").map((para, i) => (
                <p key={i} style={{ margin: "0 0 14px" }}>{para}</p>
              ))}
            </div>
          </div>
        )}

        {isEnding && showReflection && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <button
              onClick={onFinishRun}
              style={{
                width: "100%",
                padding: "16px 20px",
                background: COLORS.csuGreen,
                color: "white",
                border: "none",
                borderRadius: 10,
                fontSize: 15,
                fontWeight: 600,
                cursor: "pointer",
                fontFamily: SANS,
              }}
              onMouseEnter={(e) => (e.target.style.background = COLORS.csuGreenLight)}
              onMouseLeave={(e) => (e.target.style.background = COLORS.csuGreen)}
            >
              {completedRunsCount + 1 >= REQUIRED_PATHS()
                ? "Complete module"
                : `Finish path ${completedRunsCount + 1} of ${REQUIRED_PATHS()}. Try a different path next`}
            </button>
            <p style={{
              fontSize: 12,
              color: COLORS.textMuted,
              textAlign: "center",
              fontFamily: SANS,
              margin: "4px 0 0",
            }}>
              {completedRunsCount + 1 >= REQUIRED_PATHS()
                ? "You'll see a summary of what you've learned, then submit your completion."
                : `Complete ${REQUIRED_PATHS()} paths to finish the module.`}
            </p>
          </div>
        )}

        {/* Choices (skip for text_message since it handles its own) */}
        {!isEnding && !isTextSim && node.choices && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              fontSize: 12,
              fontWeight: 700,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: COLORS.textMuted,
              marginBottom: 4,
              fontFamily: SANS,
            }}>
              <TrailForkIcon size={16} color={COLORS.csuGreen} />
              <span>What do you do?</span>
            </div>
            {node.choices.map((choice, i) => {
              const exists = !!MOD.scenes[choice.next];
              return (
                <button
                  key={i}
                  onClick={() => onChoice(choice.next)}
                  disabled={choiceMade || !exists}
                  style={{
                    display: "block",
                    width: "100%",
                    padding: "16px 20px",
                    background: (choiceMade || !exists) ? "#f5f4f0" : "white",
                    border: `1.5px solid ${COLORS.borderLight}`,
                    borderRadius: 10,
                    fontSize: 15,
                    lineHeight: 1.5,
                    color: (choiceMade || !exists) ? COLORS.textMuted : COLORS.textPrimary,
                    cursor: (choiceMade || !exists) ? "default" : "pointer",
                    textAlign: "left",
                    fontFamily: SERIF,
                    boxShadow: choiceMade ? "none" : "0 1px 4px rgba(0,0,0,0.04)",
                    opacity: !exists ? 0.5 : 1,
                  }}
                  onMouseEnter={(e) => {
                    if (!choiceMade && exists) {
                      e.target.style.borderColor = COLORS.csuGreen;
                      e.target.style.boxShadow = "0 2px 8px rgba(30,77,43,0.1)";
                    }
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.borderColor = COLORS.borderLight;
                    e.target.style.boxShadow = "0 1px 4px rgba(0,0,0,0.04)";
                  }}
                >
                  {choice.text}{!exists && " (coming soon)"}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <style>{`
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      <Footer />
    </PageWrapper>
  );
}

// ============================================================
// SMALL SHARED PIECES
// ============================================================
const sectionLabel = {
  fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase",
  color: COLORS.csuGreen, fontFamily: SANS,
};

function PrimaryButton({ children, onClick, href, style, disabled }) {
  const base = {
    display: "block", width: "100%", padding: "16px 20px", boxSizing: "border-box",
    background: disabled ? "#b9b9b3" : COLORS.csuGreen, color: "white", border: "none", borderRadius: 10,
    fontSize: 15, fontWeight: 600, cursor: disabled ? "default" : "pointer", fontFamily: SANS,
    textAlign: "center", textDecoration: "none", boxShadow: disabled ? "none" : "0 4px 12px rgba(30,77,43,0.15)",
    ...style,
  };
  const hover = (on) => (e) => { if (!disabled) e.currentTarget.style.background = on ? COLORS.csuGreenLight : COLORS.csuGreen; };
  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" onClick={onClick} style={base} onMouseEnter={hover(true)} onMouseLeave={hover(false)}>
        {children}
      </a>
    );
  }
  return (
    <button onClick={onClick} disabled={disabled} style={base} onMouseEnter={hover(true)} onMouseLeave={hover(false)}>
      {children}
    </button>
  );
}

function SecondaryButton({ children, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        display: "block", width: "100%", padding: "14px 20px", background: "white", color: COLORS.csuGreen,
        border: `2px solid ${COLORS.csuGreen}`, borderRadius: 10, fontSize: 14, fontWeight: 600,
        cursor: "pointer", fontFamily: SANS, textAlign: "center",
      }}
    >
      {children}
    </button>
  );
}

const endingColor = (type) => (type === "good" ? COLORS.trailOpen : type === "mixed" ? COLORS.trailCaution : COLORS.trailClosed);
const endingWord = (type) => (type === "good" ? "Strong outcome" : type === "mixed" ? "Mixed outcome" : "Hard outcome");

function PathsSummary({ completedRuns }) {
  return (
    <div style={{
      background: "white", borderRadius: 10, border: `1px solid ${COLORS.borderLight}`,
      padding: "20px 24px", marginBottom: 32, boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
    }}>
      <div style={{ ...sectionLabel, marginBottom: 12 }}>Your Paths</div>
      {completedRuns.map((run, i) => (
        <div key={i} style={{
          display: "flex", alignItems: "flex-start", gap: 10, padding: "10px 0",
          borderTop: i > 0 ? `1px solid ${COLORS.borderLight}` : "none",
        }}>
          <div style={{
            flexShrink: 0, width: 24, height: 24, borderRadius: "50%", display: "flex", alignItems: "center",
            justifyContent: "center", fontSize: 11, fontWeight: 700, fontFamily: SANS, color: "white",
            background: endingColor(run.endingType),
          }}>
            {i + 1}
          </div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 600, color: COLORS.textPrimary, fontFamily: SANS }}>
              {(MOD.scenes[run.endingId] && MOD.scenes[run.endingId].label) || run.endingId}
            </div>
            <div style={{ fontSize: 12, color: COLORS.textMuted, fontFamily: SANS }}>{endingWord(run.endingType)}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

// ============================================================
// LANDING PAGE
// ============================================================
function LandingPage({ onStart, completedCount, onStartOver, onGoToFinish }) {
  const L = MOD.landing || {};
  const required = REQUIRED_PATHS();
  const done = completedCount >= required;
  return (
    <PageWrapper>
      <Header completedCount={completedCount} sticky={false} />

      <div style={{ maxWidth: 680, margin: "0 auto", overflow: "hidden" }}>
        <LandingMountainScene />
      </div>

      <div style={{ maxWidth: 680, margin: "0 auto", padding: "32px 20px 60px" }}>
        <div style={{ marginBottom: 40 }}>
          <h1 style={{ fontSize: 32, fontWeight: 700, color: COLORS.csuGreen, margin: "0 0 16px", lineHeight: 1.2 }}>
            {L.heading || MOD.title}
          </h1>
          <div style={{ fontSize: 17, lineHeight: 1.75, color: COLORS.textPrimary }}>
            <Paras text={L.intro} pStyle={{ margin: "0 0 16px" }} lastStyle={{ margin: 0 }} />
          </div>
        </div>

        {L.outcomes && L.outcomes.length > 0 && (
          <div style={{
            background: "white", borderRadius: 12, border: `1px solid ${COLORS.borderLight}`,
            padding: "28px 28px", marginBottom: 32, boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
          }}>
            <h2 style={{ ...sectionLabel, margin: "0 0 16px" }}>What You'll Learn</h2>
            <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 14 }}>
              {L.outcomes.map((item, i) => (
                <li key={i} style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                  <div style={{
                    flexShrink: 0, width: 26, height: 26, borderRadius: "50%", background: COLORS.csuGreen, color: "white",
                    display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700,
                    fontFamily: SANS, marginTop: 2,
                  }} aria-hidden="true">
                    {i + 1}
                  </div>
                  <p style={{ margin: 0, fontSize: 15, lineHeight: 1.6, color: COLORS.textSecondary }}>{rich(item)}</p>
                </li>
              ))}
            </ol>
          </div>
        )}

        {L.showTrailMap !== false && (
          <section aria-labelledby="trailmap-intro" style={{
            background: "white", borderRadius: 12, border: `1px solid ${COLORS.borderLight}`,
            padding: "28px 28px 18px", marginBottom: 32, boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
          }}>
            <h2 id="trailmap-intro" style={{ ...sectionLabel, margin: "0 0 6px" }}>{cfg("trailMap.landingEyebrow", "Before You Begin")}</h2>
            <div style={{ fontSize: 20, fontWeight: 700, color: COLORS.csuGreen, margin: "0 0 12px" }}>{cfg("trailMap.landingHeading", "The Trail Map")}</div>
            <div style={{ fontSize: 15, lineHeight: 1.7, color: COLORS.textSecondary, marginBottom: 18 }}>
              <Paras text={cfg("trailMap.landingIntro", "This module uses NavigateAI, the Academic Integrity Program's trail map for using AI in your courses. It rests on two principles: know your instructor's expectations, and be transparent about how you use AI. Every use of AI falls on one of three trails.")} pStyle={{ margin: "0 0 10px" }} lastStyle={{ margin: 0 }} />
            </div>
            <TrailSignList />
            <div style={{ fontSize: 14, lineHeight: 1.6, color: COLORS.textSecondary, fontFamily: SANS, margin: "6px 0 10px" }}>
              {cfg("trailMap.landingNote", "As you make choices, trail signs will show you where each decision falls. You can open the Trail Map from the top of the screen at any time.")}
            </div>
            <GuideLink style={{ display: "inline-block", color: COLORS.csuGreen, fontSize: 14, fontFamily: SANS, fontWeight: 600, padding: "6px 0" }} />
          </section>
        )}

        {L.howItWorks && (
          <div style={{
            background: "#f0f8f2", borderRadius: 12, border: `1px solid ${COLORS.trailOpen}33`,
            padding: "24px 28px", marginBottom: 40,
          }}>
            <h2 style={{ ...sectionLabel, margin: "0 0 10px" }}>How It Works</h2>
            <div style={{ fontSize: 15, lineHeight: 1.7, color: COLORS.textSecondary }}>
              <Paras text={L.howItWorks} pStyle={{ margin: "0 0 10px" }} lastStyle={{ margin: 0 }} />
            </div>
          </div>
        )}

        {completedCount > 0 && (
          <div style={{
            background: "white", border: `1px solid ${COLORS.borderLight}`, borderLeft: `4px solid ${COLORS.csuGold}`,
            borderRadius: "0 10px 10px 0", padding: "14px 18px", marginBottom: 20, fontFamily: SANS,
            fontSize: 14, color: COLORS.textSecondary, lineHeight: 1.5,
          }}>
            {done
              ? `Welcome back. You've already completed ${completedCount} paths, so you're ready to submit your completion.`
              : `Welcome back. You've completed ${completedCount} of ${required} paths. Pick up where you left off.`}
          </div>
        )}

        {done ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <PrimaryButton onClick={onGoToFinish} style={{ padding: "18px 24px", fontSize: 17, fontWeight: 700, borderRadius: 12 }}>
              Go to the completion step
            </PrimaryButton>
            <SecondaryButton onClick={onStart}>Explore another path first</SecondaryButton>
          </div>
        ) : (
          <PrimaryButton onClick={onStart} style={{ padding: "18px 24px", fontSize: 17, fontWeight: 700, borderRadius: 12 }}>
            {completedCount > 0 ? `Start path ${completedCount + 1}` : (L.startButton || "Begin the Scenario")}
          </PrimaryButton>
        )}

        {completedCount > 0 && (
          <button
            onClick={onStartOver}
            style={{
              display: "block", margin: "16px auto 0", background: "none", border: "none",
              color: COLORS.textMuted, fontSize: 13, fontFamily: SANS, textDecoration: "underline", cursor: "pointer",
            }}
          >
            Not you, or want a fresh start? Start over
          </button>
        )}
      </div>
      <Footer />
    </PageWrapper>
  );
}

// ============================================================
// WRAP-UP PAGE
// ============================================================
function WrapUpPage({ completedRuns, onContinue }) {
  const W = MOD.wrapUp || {};
  const toneStyle = (tone) => {
    if (tone === "open") return { box: { background: "#f0f8f2", borderLeft: `4px solid ${COLORS.trailOpen}` }, title: COLORS.csuGreen };
    if (tone === "caution") return { box: { background: "#fdf8ec", borderLeft: `4px solid ${COLORS.trailCaution}` }, title: COLORS.trailCaution };
    if (tone === "closed") return { box: { background: "#f5f1ec", borderLeft: `4px solid ${COLORS.trailClosed}` }, title: COLORS.trailClosed };
    return { box: { background: "white", border: `1px solid ${COLORS.borderLight}`, borderLeft: `4px solid ${COLORS.csuGreen}` }, title: COLORS.csuGreen };
  };
  return (
    <PageWrapper>
      <Header completedCount={completedRuns.length} showTrailMapBtn={false} />

      <div style={{ maxWidth: 680, margin: "0 auto", overflow: "hidden" }}>
        <WrapUpPanorama />
      </div>

      <div style={{ maxWidth: 680, margin: "0 auto", padding: "32px 20px 60px" }}>
        <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: COLORS.csuGoldDeep, marginBottom: 8, fontFamily: SANS }}>
          {W.eyebrow || "The Vantage Point"}
        </div>
        <h1 style={{ fontSize: 28, fontWeight: 700, color: COLORS.csuGreen, margin: "0 0 8px", lineHeight: 1.2 }}>
          {W.heading || "What You've Learned"}
        </h1>
        <p style={{ fontSize: 15, color: COLORS.textSecondary, fontFamily: SANS, margin: "0 0 32px" }}>
          You explored {completedRuns.length} path{completedRuns.length > 1 ? "s" : ""} through this scenario, each one a different set of decisions with real consequences.
        </p>

        <PathsSummary completedRuns={completedRuns} />

        {W.takeaways && W.takeaways.length > 0 && (
          <div style={{ marginBottom: 32 }}>
            <h2 style={{ fontSize: 20, fontWeight: 700, color: COLORS.csuGreen, margin: "0 0 16px" }}>{W.takeawaysHeading || "Things to Carry Forward"}</h2>
            {W.takeaways.map((t, i) => {
              const s = toneStyle(t.tone);
              return (
                <div key={i} style={{ ...s.box, borderRadius: "0 10px 10px 0", padding: "18px 22px", marginBottom: 14 }}>
                  <div style={{ fontWeight: 700, fontSize: 15, color: s.title, marginBottom: 6 }}>{t.title}</div>
                  <p style={{ fontSize: 14, lineHeight: 1.65, color: COLORS.textSecondary, margin: 0, fontFamily: SANS }}>{rich(t.text)}</p>
                </div>
              );
            })}
          </div>
        )}

        {W.closing && (
          <div style={{ background: COLORS.csuGreen, borderRadius: 12, padding: "28px 28px", marginBottom: 32, color: "white", fontSize: 16, lineHeight: 1.7 }}>
            <Paras text={W.closing} pStyle={{ margin: "0 0 12px" }} lastStyle={{ margin: 0 }} />
          </div>
        )}

        <PrimaryButton onClick={onContinue}>Continue to submit your completion</PrimaryButton>
      </div>
      <Footer />
    </PageWrapper>
  );
}

// ============================================================
// COMPLETION PAGE
// Opens the Microsoft Form with the student's results filled in,
// then explains how to save the receipt for Canvas.
// ============================================================
const FORM_TOKENS = ["MODULE_NAME", "ENDINGS_REACHED", "PATHS_TAKEN", "MINUTES_SPENT", "PATHS_COMPLETED"];

function buildFormValues(completedRuns, totalTimeMs) {
  const label = (id) => (MOD.scenes[id] && MOD.scenes[id].label) || id;
  return {
    MODULE_NAME: `${MOD.title} [${MOD.id}]`,
    ENDINGS_REACHED: completedRuns.map((r, i) => `${i + 1}. ${label(r.endingId)} (${r.endingType})`).join(" | "),
    PATHS_TAKEN: completedRuns.map((r, i) => `Path ${i + 1}: ${r.path.join(" > ")}`).join(" | "),
    MINUTES_SPENT: String(Math.max(1, Math.round((totalTimeMs || 0) / 60000))),
    PATHS_COMPLETED: String(completedRuns.length),
  };
}

function fillFormLink(link, values) {
  let url = link;
  for (const token of FORM_TOKENS) {
    url = url.split(token).join(encodeURIComponent(values[token] || ""));
  }
  return url;
}

function formDestination() {
  const params = new URLSearchParams(window.location.search);
  const dest = params.get("d") || MOD.form || "default";
  return { dest, link: cfg(`forms.${dest}`, "") };
}

function CompletionPage({ completedRuns, totalTimeMs, onTryAgain }) {
  const [opened, setOpened] = useState(false);
  const { dest, link } = formDestination();
  const url = link ? fillFormLink(link, buildFormValues(completedRuns, totalTimeMs)) : null;
  const showReceiptSteps = dest === "default" || MOD.receiptForCanvas !== false;

  const step = (n, title, body, extra) => (
    <li style={{ display: "flex", gap: 14, alignItems: "flex-start", padding: "18px 0", borderTop: n > 1 ? `1px solid ${COLORS.borderLight}` : "none" }}>
      <div style={{
        flexShrink: 0, width: 30, height: 30, borderRadius: "50%", background: COLORS.csuGreen, color: "white",
        display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 700, fontFamily: SANS,
      }} aria-hidden="true">{n}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: 16, color: COLORS.textPrimary, fontFamily: SANS, marginBottom: 4 }}>{title}</div>
        <div style={{ fontSize: 14, lineHeight: 1.6, color: COLORS.textSecondary, fontFamily: SANS }}>{body}</div>
        {extra}
      </div>
    </li>
  );

  return (
    <PageWrapper>
      <Header completedCount={completedRuns.length} showTrailMapBtn={false} />
      <div style={{ maxWidth: 680, margin: "0 auto", padding: "40px 20px 60px" }}>
        <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: COLORS.csuGoldDeep, marginBottom: 8, fontFamily: SANS }}>
          Last step
        </div>
        <h1 style={{ fontSize: 28, fontWeight: 700, color: COLORS.csuGreen, margin: "0 0 8px", lineHeight: 1.2 }}>
          Submit your completion
        </h1>
        <p style={{ fontSize: 15, color: COLORS.textSecondary, fontFamily: SANS, margin: "0 0 28px", lineHeight: 1.6 }}>
          Your paths through the scenario are already filled in on the form. It takes about two minutes.
        </p>

        <div style={{
          background: "white", borderRadius: 12, border: `1px solid ${COLORS.borderLight}`,
          padding: "8px 24px", marginBottom: 24, boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
        }}>
          <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {step(1, "Open the completion form",
              <>Sign in with your CSU account if asked. Add your CSU ID, course, and instructor, answer the short questions, and select <strong>Submit</strong>. Leave the pre-filled answers about your paths as they are.</>,
              url ? (
                <div style={{ marginTop: 14 }}>
                  <PrimaryButton href={url} onClick={() => setOpened(true)}>Open the completion form ↗</PrimaryButton>
                  <div style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 8, fontFamily: SANS }}>Opens in a new tab. Keep this page open.</div>
                </div>
              ) : (
                <div role="alert" style={{ marginTop: 14, padding: "12px 14px", background: "#fdf8ec", borderLeft: `3px solid ${COLORS.trailCaution}`, borderRadius: "0 6px 6px 0", fontSize: 13, color: COLORS.textSecondary, fontFamily: SANS, lineHeight: 1.5 }}>
                  The completion form isn't connected yet. {dest !== "default" ? `(No form is set up for "${dest}" in config.yaml.) ` : ""}If you're a student, please contact the person who assigned this module.
                </div>
              ))}
            {showReceiptSteps && step(2, "Get your receipt",
              <>Before you select <strong>Submit</strong>, check the box to <strong>send yourself an email receipt</strong>. The receipt goes to your CSU email and confirms that you completed the form.</>)}
            {showReceiptSteps && step(3, "Turn it in on Canvas",
              <>If your instructor assigned this module, upload the receipt email (as a PDF or a screenshot) to their Canvas assignment. That's your proof of completion.</>)}
          </ol>
        </div>

        {opened && (
          <div role="status" style={{ marginBottom: 24, padding: "12px 16px", background: "#f0f8f2", borderRadius: 8, borderLeft: `3px solid ${COLORS.trailOpen}`, fontSize: 14, color: COLORS.textSecondary, fontFamily: SANS, lineHeight: 1.5 }}>
            The form opened in a new tab. Once you've submitted it and saved your receipt, you're done. Nice work.
          </div>
        )}

        <PathsSummary completedRuns={completedRuns} />

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <SecondaryButton onClick={onTryAgain}>Explore another path</SecondaryButton>
          <GuideLink style={{ display: "block", textAlign: "center", color: COLORS.csuGreen, fontSize: 14, fontFamily: SANS, fontWeight: 600, textDecoration: "none", padding: "12px" }} />
        </div>
      </div>
      <Footer />
    </PageWrapper>
  );
}

// ============================================================
// HOME PAGE (no module chosen): lists modules from catalog.yaml
// ============================================================
function HomePage({ catalog }) {
  const list = (catalog && catalog.modules) || [];
  return (
    <PageWrapper>
      <Header sticky={false} />
      <div style={{ maxWidth: 680, margin: "0 auto", padding: "40px 20px 60px" }}>
        <h1 style={{ fontSize: 30, fontWeight: 700, color: COLORS.csuGreen, margin: "0 0 12px" }}>{cfg("siteTitle", "Learning Modules")}</h1>
        <p style={{ fontSize: 16, lineHeight: 1.7, color: COLORS.textSecondary, margin: "0 0 28px" }}>
          {cfg("siteIntro", "Short, interactive scenarios about academic integrity. Choose a module to begin.")}
        </p>
        {list.length === 0 && <p style={{ fontFamily: SANS, color: COLORS.textMuted }}>No modules are listed yet.</p>}
        {list.map((m) => (
          <a
            key={m.id}
            href={`?m=${encodeURIComponent(m.id)}`}
            style={{
              display: "block", background: "white", borderRadius: 12, border: `1px solid ${COLORS.borderLight}`,
              padding: "22px 24px", marginBottom: 16, textDecoration: "none", color: "inherit",
              boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
            }}
          >
            <div style={{ fontSize: 19, fontWeight: 700, color: COLORS.csuGreen, marginBottom: 6 }}>{m.title}</div>
            {m.description && <div style={{ fontSize: 15, lineHeight: 1.6, color: COLORS.textSecondary, marginBottom: 8 }}>{m.description}</div>}
            <div style={{ fontSize: 13, fontFamily: SANS, color: COLORS.csuGreenLight, fontWeight: 600 }}>
              {m.minutes ? `About ${m.minutes} minutes · ` : ""}Start module →
            </div>
          </a>
        ))}
      </div>
      <Footer />
    </PageWrapper>
  );
}

function MessagePage({ title, children }) {
  return (
    <PageWrapper>
      <Header sticky={false} />
      <div style={{ maxWidth: 680, margin: "0 auto", padding: "40px 20px 60px", fontFamily: SANS }}>
        <h1 style={{ fontSize: 26, fontWeight: 700, color: COLORS.csuGreen, margin: "0 0 12px", fontFamily: SERIF }}>{title}</h1>
        <div style={{ fontSize: 15, lineHeight: 1.6, color: COLORS.textSecondary }}>{children}</div>
      </div>
      <Footer />
    </PageWrapper>
  );
}

// ============================================================
// MAIN APP (one module)
// Progress is kept in sessionStorage so a refresh doesn't lose
// it, but it clears when the browser tab closes (shared computers).
// ============================================================
const storeKey = () => `nav-module:${MOD.id}`;
function loadProgress() {
  try {
    const raw = window.sessionStorage.getItem(storeKey());
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (!Array.isArray(p.completedRuns)) return null;
    // Drop runs whose ending no longer exists (module was edited).
    p.completedRuns = p.completedRuns.filter((r) => MOD.scenes[r.endingId] && MOD.scenes[r.endingId].ending);
    return p;
  } catch (e) {
    return null;
  }
}
function saveProgress(p) {
  try { window.sessionStorage.setItem(storeKey(), JSON.stringify(p)); } catch (e) { /* storage unavailable */ }
}
function clearProgress() {
  try { window.sessionStorage.removeItem(storeKey()); } catch (e) { /* storage unavailable */ }
}

function App() {
  const saved = useRef(loadProgress()).current;
  const start = MOD.startScene;
  const [phase, setPhase] = useState("landing"); // landing | scenario | wrapup | complete
  const [currentNode, setCurrentNode] = useState(start);
  const [history, setHistory] = useState([start]);
  const [choiceMade, setChoiceMade] = useState(false);
  const [fadeIn, setFadeIn] = useState(true);
  const [showReflection, setShowReflection] = useState(false);
  const [showTrailMap, setShowTrailMap] = useState(false);
  const [completedRuns, setCompletedRuns] = useState(saved ? saved.completedRuns : []);
  const [showSyllabus, setShowSyllabus] = useState(false);
  const [moduleStartTime, setModuleStartTime] = useState(saved && saved.moduleStartTime ? saved.moduleStartTime : Date.now());
  const [pathStartTime, setPathStartTime] = useState(null);
  const contentRef = useRef(null);

  const node = MOD.scenes[currentNode];

  useEffect(() => { saveProgress({ completedRuns, moduleStartTime }); }, [completedRuns, moduleStartTime]);

  useEffect(() => {
    setFadeIn(false);
    const t = setTimeout(() => setFadeIn(true), 50);
    return () => clearTimeout(t);
  }, [currentNode]);

  useEffect(() => {
    try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (e) { window.scrollTo(0, 0); }
  }, [currentNode, showReflection, phase]);

  const resetPath = () => {
    setCurrentNode(start);
    setHistory([start]);
    setChoiceMade(false);
    setShowReflection(false);
    setPathStartTime(Date.now());
  };

  const handleStart = () => { resetPath(); setPhase("scenario"); };

  const handleChoice = (next) => {
    if (!MOD.scenes[next]) return;
    setChoiceMade(true);
    setTimeout(() => {
      setCurrentNode(next);
      setHistory((h) => [...h, next]);
      setChoiceMade(false);
      setShowReflection(false);
    }, 300);
  };

  const handleFinishRun = () => {
    const now = Date.now();
    const newRun = {
      endingId: currentNode,
      endingType: node.endingType,
      path: [...history],
      timestamp: new Date().toISOString(),
      durationMs: pathStartTime ? now - pathStartTime : 0,
    };
    const updated = [...completedRuns, newRun];
    setCompletedRuns(updated);
    if (updated.length >= REQUIRED_PATHS()) {
      setPhase("wrapup");
    } else {
      resetPath();
    }
  };

  const handleStartOver = () => {
    clearProgress();
    setCompletedRuns([]);
    setModuleStartTime(Date.now());
    resetPath();
    setPhase("landing");
  };

  if (phase === "landing") {
    return (
      <LandingPage
        onStart={handleStart}
        completedCount={completedRuns.length}
        onStartOver={handleStartOver}
        onGoToFinish={() => setPhase("complete")}
      />
    );
  }
  if (phase === "wrapup") {
    return <WrapUpPage completedRuns={completedRuns} onContinue={() => setPhase("complete")} />;
  }
  if (phase === "complete") {
    return <CompletionPage completedRuns={completedRuns} onTryAgain={handleStart} totalTimeMs={Date.now() - moduleStartTime} />;
  }

  const isEnding = node && node.ending;
  const progress = isEnding ? 100 : Math.min(90, (history.length / 5) * 100);

  return (
    <>
      {showTrailMap && <TrailMapOverlay onClose={() => setShowTrailMap(false)} />}
      <ScenarioRenderer
        key={currentNode}
        node={node}
        choiceMade={choiceMade}
        onChoice={handleChoice}
        showReflection={showReflection}
        onRevealReflection={() => setShowReflection(true)}
        onFinishRun={handleFinishRun}
        completedRunsCount={completedRuns.length}
        showSyllabus={showSyllabus}
        onToggleSyllabus={() => setShowSyllabus(!showSyllabus)}
        fadeIn={fadeIn}
        contentRef={contentRef}
        onTrailMap={() => setShowTrailMap(true)}
        progress={progress}
      />
    </>
  );
}

// ============================================================
// LOADING A MODULE FILE
// ============================================================
function normalizeModule(id, raw) {
  if (!raw || typeof raw !== "object") throw new Error("The file is empty or isn't laid out as a module.");
  if (!raw.scenes || typeof raw.scenes !== "object") throw new Error('The file has no "scenes:" section.');
  const screenDefaults = raw.screens || {};
  const scenes = {};
  for (const [sid, s] of Object.entries(raw.scenes)) {
    if (!s || typeof s !== "object") continue;
    const sim = s.simulation || null;
    let simulation = null, simulationData = null;
    if (sim) {
      const { type, ...rest } = sim;
      simulation = type;
      simulationData = { ...(screenDefaults[type] || {}), ...rest };
    }
    scenes[sid] = {
      id: sid,
      scene: s.scene || "",
      timeOfDay: s.time || null,
      contextNote: s.context || null,
      trailTag: s.trail || null,
      trailNote: s.trailNote || null,
      text: s.text || "",
      simulation,
      simulationData,
      choices: s.choices || null,
      ending: !!s.ending,
      endingType: s.ending || null,
      label: s.label || null,
      reflection: s.reflection || null,
    };
  }
  return {
    id,
    title: raw.title || "Learning Module",
    description: raw.description || "",
    requiredPaths: Number(raw.requiredPaths) || 2,
    startScene: raw.startScene || "start",
    form: raw.form || null,
    receiptForCanvas: raw.receiptForCanvas,
    landing: raw.landing || {},
    courseStatement: raw.courseStatement || null,
    wrapUp: raw.wrapUp || {},
    scenes,
  };
}

// Returns a list of plain-language problems with the module file.
function checkModule(m) {
  const problems = [];
  if (!m.scenes[m.startScene]) problems.push(`The start scene "${m.startScene}" doesn't exist.`);
  const validTrail = ["open", "caution", "closed"];
  const validEnding = ["good", "mixed", "bad"];
  const validTypes = ["ai_chat", "text_message", "canvas_syllabus", "email_inbox", "graded_return"];
  for (const s of Object.values(m.scenes)) {
    const links = [...(s.choices || []), ...((s.simulationData && s.simulationData.replies) || [])];
    for (const c of links) {
      if (!c.next) problems.push(`Scene "${s.id}" has a choice with no "next:".`);
      else if (!m.scenes[c.next]) problems.push(`Scene "${s.id}" has a choice that leads to "${c.next}", but there is no scene with that name.`);
    }
    if (s.trailTag && !validTrail.includes(s.trailTag)) problems.push(`Scene "${s.id}" has trail "${s.trailTag}". Use open, caution, or closed.`);
    if (s.ending && !validEnding.includes(s.endingType)) problems.push(`Scene "${s.id}" has ending "${s.endingType}". Use good, mixed, or bad.`);
    if (s.ending && !s.label) problems.push(`Ending "${s.id}" needs a "label:" (the short name students see in their summary).`);
    if (!s.ending && links.length === 0) problems.push(`Scene "${s.id}" isn't an ending but has no choices, so students would get stuck.`);
    if (s.simulation && !validTypes.includes(s.simulation)) problems.push(`Scene "${s.id}" uses a screen type "${s.simulation}" that the player doesn't know.`);
    if (!s.simulation && !s.text) problems.push(`Scene "${s.id}" has no text.`);
  }
  // Unreachable scenes
  const seen = new Set();
  const queue = [m.startScene];
  while (queue.length) {
    const sid = queue.pop();
    if (seen.has(sid) || !m.scenes[sid]) continue;
    seen.add(sid);
    const s = m.scenes[sid];
    for (const c of [...(s.choices || []), ...((s.simulationData && s.simulationData.replies) || [])]) queue.push(c.next);
  }
  for (const sid of Object.keys(m.scenes)) if (!seen.has(sid)) problems.push(`Scene "${sid}" can't be reached from the start.`);
  return problems;
}

async function loadYaml(path) {
  const res = await fetch(path, { cache: "no-cache" });
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  const text = await res.text();
  try {
    return yaml.load(text);
  } catch (e) {
    const line = e.mark ? e.mark.line + 1 : null;
    const err = new Error(`${path}${line ? `, line ${line}` : ""}: ${e.reason || e.message}`);
    err.yaml = true;
    throw err;
  }
}

async function boot() {
  const root = createRoot(document.getElementById("root"));
  const params = new URLSearchParams(window.location.search);
  const id = (params.get("m") || "").trim();

  try {
    CONFIG = (await loadYaml("config.yaml")) || {};
  } catch (e) {
    console.warn("config.yaml could not be loaded:", e.message);
    CONFIG = {};
  }

  if (!id) {
    let catalog = null;
    try { catalog = await loadYaml("catalog.yaml"); } catch (e) { console.warn("catalog.yaml could not be loaded:", e.message); }
    document.title = cfg("siteTitle", "Learning Modules");
    root.render(<HomePage catalog={catalog} />);
    return;
  }

  if (!/^[a-z0-9][a-z0-9-]*$/i.test(id)) {
    root.render(<MessagePage title="Module not found">That link doesn't point to a module. Check the address and try again.</MessagePage>);
    return;
  }

  let raw;
  try {
    raw = await loadYaml(`modules/${id}.yaml`);
  } catch (e) {
    if (e.yaml) {
      root.render(
        <MessagePage title="This module has a formatting problem">
          <p>The module file couldn't be read. If you're a student, please let the person who shared this link know.</p>
          <p style={{ fontFamily: MONO, fontSize: 13, background: "white", padding: 12, borderRadius: 6, border: `1px solid ${COLORS.borderLight}` }}>{e.message}</p>
        </MessagePage>
      );
    } else {
      root.render(
        <MessagePage title="Module not found">
          We couldn't find a module called "{id}". Check the link, or <a href="./" style={{ color: COLORS.csuGreen }}>see all modules</a>.
        </MessagePage>
      );
    }
    return;
  }

  try {
    MOD = normalizeModule(id, raw);
  } catch (e) {
    root.render(<MessagePage title="This module has a formatting problem"><p>{e.message}</p></MessagePage>);
    return;
  }

  const problems = checkModule(MOD);
  if (problems.length) console.warn(`Problems in modules/${id}.yaml:\n- ` + problems.join("\n- "));
  document.title = MOD.title;

  if (params.has("check")) {
    root.render(
      <MessagePage title={`Checking modules/${id}.yaml`}>
        {problems.length === 0 ? (
          <p style={{ color: COLORS.trailOpen, fontWeight: 600 }}>No problems found. {Object.keys(MOD.scenes).length} scenes, {Object.values(MOD.scenes).filter((s) => s.ending).length} endings, and every choice leads somewhere.</p>
        ) : (
          <>
            <p>Found {problems.length} problem{problems.length > 1 ? "s" : ""}:</p>
            <ul>{problems.map((p, i) => <li key={i} style={{ marginBottom: 6 }}>{p}</li>)}</ul>
          </>
        )}
        <p><a href={`?m=${encodeURIComponent(id)}`} style={{ color: COLORS.csuGreen }}>Play the module →</a></p>
      </MessagePage>
    );
    return;
  }

  root.render(<App />);
}

boot();
